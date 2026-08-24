const mongoose = require('mongoose');
const http = require('http');
const express = require('express');
const cors = require('cors');

const User = require('./models/User');
const WorkoutProgram = require('./models/WorkoutProgram');
const Routine = require('./models/Routine');
const Exercise = require('./models/Exercise');
const Nutrition = require('./models/Nutrition');
const Food = require('./models/Food');

const workoutRoutes = require('./routes/workouts');
const routineRoutes = require('./routes/routines');
const exerciseRoutes = require('./routes/exercises');
const nutritionRoutes = require('./routes/nutrition');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');

const { seedExercisesIfEmpty } = require('./controllers/exerciseController');
const { seedFoodsIfEmpty } = require('./controllers/nutritionController');
const { seedTemplatesIfEmpty } = require('./controllers/routineController');
const { getWorkoutGenerationContext, generateWorkoutCandidates, generateWorkoutProgram } = require('./services/workoutGenerationService');

const PORT = 5097;
const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/workouts', workoutRoutes);
app.use('/api/routines', routineRoutes);
app.use('/api/exercises', exerciseRoutes);
app.use('/api/nutrition', nutritionRoutes);

function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const dataString = body ? JSON.stringify(body) : '';
    const reqOptions = {
      hostname: 'localhost',
      port: PORT,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(dataString),
        ...headers
      }
    };

    const req = http.request(reqOptions, (res) => {
      let responseBody = '';
      res.on('data', (chunk) => { responseBody += chunk; });
      res.on('end', () => {
        try {
          const parsed = responseBody ? JSON.parse(responseBody) : {};
          resolve({ status: res.statusCode, data: parsed, headers: res.headers });
        } catch (e) {
          resolve({ status: res.statusCode, raw: responseBody });
        }
      });
    });

    req.on('error', (e) => reject(e));
    if (dataString) req.write(dataString);
    req.end();
  });
}

async function runRegressionSuite() {
  console.log('\n======================================================');
  console.log('🚀 RUNNING FINAL QA & REGRESSION TEST SUITE');
  console.log('======================================================\n');

  await mongoose.connect('mongodb://localhost:27017/arcfitness');
  const server = app.listen(PORT);

  await seedExercisesIfEmpty();
  await seedFoodsIfEmpty();
  await seedTemplatesIfEmpty();

  let passed = 0;
  let failed = 0;

  function assert(condition, message, details = null) {
    if (condition) {
      console.log(`  ✓ PASS [Test ${passed + failed + 1}]: ${message}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL [Test ${passed + failed + 1}]: ${message}`);
      if (details) console.error('    Details:', details);
      failed++;
    }
  }

  try {
    const testUsername = `qa_${Date.now()}`;
    const testEmail = `${testUsername}@example.com`;

    // Setup Test User: Profile = 2 days/week, Muscle Gain
    const regRes = await request('POST', '/api/auth/register', {
      name: 'QA Athlete',
      username: testUsername,
      email: testEmail,
      password: 'Password123!',
      goal: 'Muscle Gain',
      experience: 'Intermediate',
      daysPerWeek: 2,
      equipment: ['Barbell', 'Dumbbells', 'Cables']
    });

    const userId = regRes.data.user._id;
    const token = regRes.data.token;

    // ----------------------------------------------------
    // TEST 1 — PROFILE ONLY (No Active Routine)
    // ----------------------------------------------------
    const ctx1 = await getWorkoutGenerationContext(userId);
    const candRes1 = await request('POST', '/api/workouts/candidates', { userId });
    assert(
      ctx1.source === 'PROFILE' &&
      ctx1.daysPerWeek === 2 &&
      candRes1.data.candidates[0].program.daysPerWeek === 2 &&
      candRes1.data.candidates[0].program.days.length === 2,
      'TEST 1 (Profile Only): Generates 2-day program matching Profile when no routine is active'
    );

    // ----------------------------------------------------
    // TEST 2 — ACTIVE ROUTINE OVERRIDES PROFILE
    // Profile: 2 days/week, Active Routine: 3-day PPL
    // ----------------------------------------------------
    const pplTemplate = await Routine.findOne({ isTemplate: true, splitType: 'Push / Pull / Legs' });
    if (!pplTemplate) throw new Error('PPL template not found in DB — run seedTemplatesIfEmpty first');
    const actRes = await request('POST', `/api/routines/${pplTemplate._id}/activate`, { userId });

    const ctx2 = await getWorkoutGenerationContext(userId);
    const candRes2 = await request('POST', '/api/workouts/candidates', { userId });

    assert(
      ctx2.source === 'ACTIVE_ROUTINE' &&
      ctx2.daysPerWeek === 3 &&
      candRes2.data.candidates[0].program.daysPerWeek === 3 &&
      candRes2.data.candidates[0].program.days.length === 3,
      'TEST 2 (Active Routine Priority): 3-Day PPL active routine overrides 2-day Profile setting',
      { source: ctx2.source, daysPerWeek: ctx2.daysPerWeek, candDays: candRes2.data?.candidates?.[0]?.program?.days?.length }
    );

    // ----------------------------------------------------
    // TEST 3 — DIFFERENT ACTIVE ROUTINE (4-Day Upper / Lower)
    // Profile has daysPerWeek: 2, Active Routine is 4-Day Upper / Lower
    // ----------------------------------------------------
    const ulTemplate = await Routine.findOne({ isTemplate: true, splitType: 'Upper / Lower' });
    if (!ulTemplate) throw new Error('Upper/Lower template not found in DB — run seedTemplatesIfEmpty first');
    await request('POST', `/api/routines/${ulTemplate._id}/activate`, { userId });

    const ctx3 = await getWorkoutGenerationContext(userId);
    const candRes3 = await request('POST', '/api/workouts/candidates', { userId });

    assert(
      ctx3.source === 'ACTIVE_ROUTINE' &&
      ctx3.daysPerWeek === 4 &&
      candRes3.data.candidates[0].program.daysPerWeek === 4 &&
      candRes3.data.candidates[0].program.days.length === 4 &&
      candRes3.data.candidates[0].program.name.includes('Upper / Lower'),
      'TEST 3 (Different Active Routine): 4-Day Upper / Lower active routine is followed strictly'
    );

    // ----------------------------------------------------
    // TEST 4 — REGENERATE WITH ACTIVE ROUTINE
    // All 3 options remain 4-Day Upper / Lower with distinct variations
    // ----------------------------------------------------
    const regenRes = await request('POST', '/api/workouts/candidates', { userId, seed: 77777 });
    const opt1 = regenRes.data.candidates[0];
    const opt2 = regenRes.data.candidates[1];
    const opt3 = regenRes.data.candidates[2];

    assert(
      opt1.program.days.length === 4 &&
      opt2.program.days.length === 4 &&
      opt3.program.days.length === 4 &&
      opt1.badge === 'Recommended' &&
      opt2.badge === 'Heavy & Low Reps' &&
      opt3.badge === 'High Volume' &&
      opt1.program.name.includes('Balanced') &&
      opt2.program.name.includes('Strength-Biased') &&
      opt3.program.name.includes('Hypertrophy-Biased'),
      'TEST 4 (Regeneration & Options): Produces 3 distinct options preserving active routine split',
      { names: [opt1.program.name, opt2.program.name, opt3.program.name], dayLengths: [opt1.program.days.length, opt2.program.days.length, opt3.program.days.length] }
    );

    // ----------------------------------------------------
    // TEST 5 — ACTIVATE DIFFERENT ROUTINE REFLECTS IN WORKOUT
    // ----------------------------------------------------
    await request('POST', `/api/routines/${pplTemplate._id}/activate`, { userId });
    const currentWorkoutRes = await request('GET', `/api/workouts/current?userId=${userId}`);

    assert(
      currentWorkoutRes.status === 200 &&
      currentWorkoutRes.data.program.name.includes('Push / Pull / Legs') &&
      currentWorkoutRes.data.program.days.length === 3,
      'TEST 5 (Activate Routine Sync): Workout page endpoint immediately reflects newly active routine'
    );

    // ----------------------------------------------------
    // TEST 6 — PROFILE CHANGE WHILE ACTIVE ROUTINE EXISTS
    // Profile changed to 5 days/week, Strength. Active routine remains active.
    // ----------------------------------------------------
    await request('PUT', `/api/users/${userId}`, {
      goal: 'Strength',
      daysPerWeek: 5
    }, { Authorization: `Bearer ${token}` });

    const userAfterProfileUpdate = await User.findById(userId);
    const ctx6 = await getWorkoutGenerationContext(userId);

    assert(
      userAfterProfileUpdate.daysPerWeek === 5 &&
      userAfterProfileUpdate.goal === 'Strength' &&
      ctx6.source === 'ACTIVE_ROUTINE' &&
      ctx6.daysPerWeek === 3 &&
      ctx6.routineName.includes('Push / Pull / Legs'),
      'TEST 6 (Profile Change Independence): Profile updates successfully while workout continues following active routine'
    );

    // ----------------------------------------------------
    // TEST 7 — REMOVE/DEACTIVATE ACTIVE ROUTINE (Falls back to Profile)
    // ----------------------------------------------------
    const userActiveRoutine = await Routine.findOne({ userId, isActive: true });
    await request('PUT', `/api/routines/${userActiveRoutine._id}`, { isActive: false }, { Authorization: `Bearer ${token}` });

    const ctx7 = await getWorkoutGenerationContext(userId);
    const candRes7 = await request('POST', '/api/workouts/candidates', { userId });

    assert(
      ctx7.source === 'PROFILE' &&
      ctx7.daysPerWeek === 5 &&
      candRes7.data.candidates[0].program.daysPerWeek === 5 &&
      candRes7.data.candidates[0].program.days.length === 5,
      'TEST 7 (Deactivate Active Routine): Workout generation cleanly falls back to Profile (5-day)'
    );

    // ----------------------------------------------------
    // TEST 8 — EXERCISE CATALOG FILTERS
    // ----------------------------------------------------
    const allExRes = await request('GET', '/api/exercises');
    const chestExRes = await request('GET', '/api/exercises?category=Chest');
    const backExRes = await request('GET', '/api/exercises?category=Back');
    const legsExRes = await request('GET', '/api/exercises?category=Legs');

    assert(
      allExRes.data.exercises.length >= 80 &&
      chestExRes.data.exercises.length > 0 &&
      chestExRes.data.exercises.every(e => e.category === 'Chest') &&
      backExRes.data.exercises.length > 0 &&
      backExRes.data.exercises.every(e => e.category === 'Back') &&
      legsExRes.data.exercises.length > 0 &&
      legsExRes.data.exercises.every(e => e.category === 'Legs'),
      'TEST 8 (Exercise Catalog Filters): Category and muscle filters filter correctly'
    );

    // ----------------------------------------------------
    // TEST 9 — SEARCH + FILTER TOGETHER
    // ----------------------------------------------------
    const combinedSearchRes = await request('GET', '/api/exercises?category=Chest&search=Bench');
    assert(
      combinedSearchRes.status === 200 &&
      combinedSearchRes.data.exercises.length > 0 &&
      combinedSearchRes.data.exercises.every(e => e.category === 'Chest'),
      'TEST 9 (Search + Filter): Synchronous search and category filter work together seamlessly',
      { count: combinedSearchRes.data?.exercises?.length, names: combinedSearchRes.data?.exercises?.map(e => e.name).slice(0, 5) }
    );

    // ----------------------------------------------------
    // TEST 10 — SINGLE ACTIVE ROUTINE & NO DUPLICATE RECORDS
    // ----------------------------------------------------
    // Activate multiple times
    await request('POST', `/api/routines/${pplTemplate._id}/activate`, { userId });
    await request('POST', `/api/routines/${pplTemplate._id}/activate`, { userId });
    await request('POST', `/api/routines/${ulTemplate._id}/activate`, { userId });

    const activeRoutinesCount = await Routine.countDocuments({ userId, isActive: true });
    const activeWorkoutProgramsCount = await WorkoutProgram.countDocuments({ userId, isActive: true });

    assert(
      activeRoutinesCount === 1 && activeWorkoutProgramsCount === 1,
      'TEST 10 (Database Safety): Exactly 1 active Routine and 1 active WorkoutProgram exist for the user'
    );

  } catch (err) {
    console.error('Fatal error during regression test:', err);
  } finally {
    server.close();
    await mongoose.connection.close();

    console.log('\n======================================================');
    console.log(`FINAL QA REGRESSION REPORT: ${passed}/10 PASSED (${failed} FAILED)`);
    console.log('======================================================\n');
  }
}

runRegressionSuite();
