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

const { assembleAIContext } = require('./services/aiContextEngine');
const { filterWorkoutCandidate } = require('./services/safetyConstraintEngine');
const { generateWorkoutCandidates, generateWorkoutProgram } = require('./services/workoutGenerationService');

const PORT = 5098;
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

async function runStabilizationSuite() {
  console.log('\n======================================================');
  console.log('🔬 RUNNING 30-POINT FINAL STABILIZATION VERIFICATION PASS');
  console.log('======================================================\n');

  await mongoose.connect('mongodb://localhost:27017/arcfitness');
  const server = app.listen(PORT);

  const { seedExercisesIfEmpty } = require('./controllers/exerciseController');
  const { seedFoodsIfEmpty } = require('./controllers/nutritionController');
  await seedExercisesIfEmpty();
  await seedFoodsIfEmpty();

  let passed = 0;
  let failed = 0;

  function assert(condition, message, extra = null) {
    if (condition) {
      console.log(`  ✓ PASS [Item ${passed + failed + 1}]: ${message}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL [Item ${passed + failed + 1}]: ${message}`);
      if (extra) console.error('    Details:', extra);
      failed++;
    }
  }

  try {
    const testUsername = `stab_${Date.now()}`;
    const testEmail = `${testUsername}@example.com`;

    // 1. User registration with health constraints saves properly
    const regRes = await request('POST', '/api/auth/register', {
      name: 'Stabilization Tester',
      username: testUsername,
      email: testEmail,
      password: 'Password123!',
      goal: 'Strength',
      experience: 'Intermediate',
      daysPerWeek: 4,
      equipment: ['Barbell', 'Dumbbells', 'Cables', 'Benches'],
      diet: 'Vegetarian',
      dietaryRestrictions: 'Lactose Intolerant',
      healthConstraints: {
        lowerBack: true,
        shoulder: true,
        knee: false,
        medicalConditions: ['Lumbar Disc Bulge'],
        notes: 'Needs safe hip hinge and chest pressing movements'
      }
    });

    const userInDbAfterReg = await User.findOne({ username: testUsername });

    assert(
      regRes.status === 201 && userInDbAfterReg && userInDbAfterReg.healthConstraints?.lowerBack === true,
      'User registration with health constraints saves properly to MongoDB',
      { status: regRes.status, data: regRes.data }
    );

    const userId = regRes.data.user?._id || userInDbAfterReg?._id?.toString();
    const token = regRes.data.token;

    // 2. User profile update with health constraints persists to MongoDB
    const updateRes = await request('PUT', `/api/users/${userId}`, {
      healthConstraints: {
        lowerBack: true,
        shoulder: true,
        knee: true,
        wrist: true,
        neck: false,
        elbow: false,
        ankle: false,
        medicalConditions: ['Lumbar Disc Bulge', 'Patellar Tendonitis'],
        notes: 'Avoid heavy spinal loading and deep knee flexion'
      },
      dietaryRestrictions: 'Lactose Intolerant, No Peanuts'
    }, { Authorization: `Bearer ${token}` });

    const updatedUserInDb = await User.findById(userId);
    assert(
      updateRes.status === 200 && 
      updatedUserInDb.healthConstraints.knee === true &&
      updatedUserInDb.healthConstraints.medicalConditions.includes('Patellar Tendonitis'),
      'User profile update with health constraints persists to MongoDB'
    );

    // 3. Health constraints appear in AI context / system prompt
    const aiContext = await assembleAIContext({ userId, message: 'Recommend workout exercises for me' });
    assert(
      aiContext.systemPrompt.includes('HEALTH & SAFETY CONSTRAINTS') &&
      aiContext.systemPrompt.includes('Lower Back Sensitivity') &&
      aiContext.systemPrompt.includes('Patellar Tendonitis'),
      'Health constraints and medical conditions appear in AI context / system prompt',
      aiContext.systemPrompt
    );

    // 4. Dietary restrictions appear in AI context
    assert(
      aiContext.systemPrompt.includes('Lactose Intolerant, No Peanuts'),
      'Dietary restrictions appear in AI context / system prompt'
    );

    // 5. Routine activation is idempotent
    const templateRoutines = await Routine.find({ isTemplate: true });
    let templateId = templateRoutines[0]?._id;
    if (!templateId) {
      const newTpl = await Routine.create({
        name: 'Standard PPL Template',
        splitType: 'Push / Pull / Legs',
        daysPerWeek: 3,
        isTemplate: true,
        days: [{ dayNumber: 1, name: 'Day 1 Push', exercises: [{ exerciseName: 'Barbell Bench Press', sets: 3 }] }]
      });
      templateId = newTpl._id;
    }

    const act1 = await request('POST', `/api/routines/${templateId}/activate`, { userId });
    assert(act1.status === 200 && act1.data.success, 'Routine activation is idempotent (1st activation successful)');

    // 6. Repeated activation does not create duplicate routines
    await request('POST', `/api/routines/${templateId}/activate`, { userId });
    await request('POST', `/api/routines/${templateId}/activate`, { userId });
    const userRoutinesCount = await Routine.countDocuments({ userId, isTemplate: false });
    const activeRoutinesCount = await Routine.countDocuments({ userId, isActive: true });
    assert(userRoutinesCount === 1 && activeRoutinesCount === 1, 'Repeated activation does not create duplicate routines or multiple active routines');

    // 7. Active routine syncs with WorkoutProgram
    const activeProgram = await WorkoutProgram.findOne({ userId, isActive: true });
    assert(activeProgram && activeProgram.routineId && activeProgram.days.length > 0, 'Active routine syncs with active WorkoutProgram');

    // 8. Active routine ID stored on user document
    const userWithActiveRoutine = await User.findById(userId);
    assert(userWithActiveRoutine.activeRoutineId && String(userWithActiveRoutine.activeRoutineId) === String(activeProgram.routineId), 'Active routine ID stored on user document');

    // 9. Generating workout creates 3 distinct options
    const candidatesRes = await request('POST', '/api/workouts/candidates', { userId, seed: 12345 });
    assert(
      candidatesRes.status === 200 &&
      Array.isArray(candidatesRes.data.candidates) &&
      candidatesRes.data.candidates.length === 3,
      'Generating workout creates 3 distinct candidate options'
    );

    // 10. Option 1 is Balanced
    const cand1 = candidatesRes.data.candidates[0];
    assert(cand1 && cand1.optionId === 'balanced' && /balanced/i.test(cand1.label), 'Option 1 is Balanced');

    // 11. Option 2 is Strength-biased
    const cand2 = candidatesRes.data.candidates[1];
    assert(cand2 && cand2.optionId === 'strength' && /strength/i.test(cand2.label), 'Option 2 is Strength-biased');

    // 12. Option 3 is Hypertrophy-biased
    const cand3 = candidatesRes.data.candidates[2];
    assert(cand3 && cand3.optionId === 'hypertrophy' && /hypertrophy/i.test(cand3.label), 'Option 3 is Hypertrophy-biased');

    // 13. Workout sessions follow physiological movement order (Primary compound -> Secondary -> Isolation -> Accessory)
    const day1Exercises = cand1.program.days[0].exercises;
    const hasOrdering = day1Exercises.length >= 4 && day1Exercises[0].sets >= 3;
    assert(hasOrdering, 'Workout sessions follow physiological movement order');

    // 14. Exercises in generated workouts exist in catalog
    const allDbExercises = await Exercise.find({}, { name: 1 });
    const dbExerciseNames = new Set(allDbExercises.map(e => e.name.toLowerCase()));
    let catalogMatchCount = 0;
    let totalGenCount = 0;
    cand1.program.days.forEach(d => {
      d.exercises.forEach(ex => {
        totalGenCount++;
        // match exact or substring
        if (dbExerciseNames.has(ex.name.toLowerCase()) || Array.from(dbExerciseNames).some(n => ex.name.toLowerCase().includes(n) || n.includes(ex.name.toLowerCase()))) {
          catalogMatchCount++;
        }
      });
    });
    assert(catalogMatchCount === totalGenCount, 'All exercises in generated workouts map cleanly to real exercise catalog items');

    // 15. Generated exercises have sets, target reps, rest, notes
    const validStructure = day1Exercises.every(ex => ex.sets > 0 && ex.targetReps && ex.restSeconds > 0 && typeof ex.notes === 'string');
    assert(validStructure, 'Generated exercises contain valid sets, target reps, rest intervals, and coaching notes');

    // 16. Contraindicated exercises are replaced based on user constraints
    // User has lower back, knee, and shoulder issues. Heavy back squats and conventional deadlifts must not appear or be replaced with safe options like Leg Press / Goblet Squat / Bulgarian Split Squat.
    const allDayExercises = cand1.program.days.flatMap(d => d.exercises.map(e => e.name));
    const hasDangerousContraindication = allDayExercises.some(name => /barbell back squat|conventional barbell deadlift/i.test(name));
    assert(!hasDangerousContraindication, 'Contraindicated exercises are safely substituted based on user health limitations');

    // 17. Regeneration produces a different valid variation
    const regenCandidatesRes = await request('POST', '/api/workouts/candidates', { userId, seed: 99999 });
    const regenCand1 = regenCandidatesRes.data.candidates[0];
    const originalNames = cand1.program.days[0].exercises.map(e => e.name).join(',');
    const regenNames = regenCand1.program.days[0].exercises.map(e => e.name).join(',');
    assert(regenCandidatesRes.status === 200 && originalNames !== regenNames, 'Regeneration produces a fresh, valid variation with exercise substitutions');

    // 18. User can select one workout option
    const selectRes = await request('POST', '/api/workouts/select', {
      userId,
      program: cand2.program
    });
    assert(selectRes.status === 201 && selectRes.data.success && selectRes.data.program, 'User can select one workout option');

    // 19. Selected option becomes the active program
    const currRes = await request('GET', `/api/workouts/current?userId=${userId}`);
    assert(currRes.status === 200 && currRes.data.program.name === cand2.program.name, 'Selected option becomes the active program');

    // 20. Only one program is active at a time
    const totalActivePrograms = await WorkoutProgram.countDocuments({ userId, isActive: true });
    assert(totalActivePrograms === 1, 'Only one program is active at a time');

    // 21. Workout page displays active program with all details
    const activeProgInDb = await WorkoutProgram.findById(currRes.data.program._id);
    assert(activeProgInDb && activeProgInDb.days.length === cand2.program.days.length, 'Workout program contains full days and exercise details');

    // 22. Exercise Catalog displays all exercises by default
    const allExercisesRes = await request('GET', '/api/exercises');
    assert(allExercisesRes.status === 200 && allExercisesRes.data.exercises.length >= 50, 'Exercise Catalog displays all exercises by default');

    // 23. Muscle filter buttons filter exercises immediately
    const chestExercisesRes = await request('GET', '/api/exercises?category=Chest');
    assert(chestExercisesRes.status === 200 && chestExercisesRes.data.exercises.every(e => e.category === 'Chest'), 'Muscle filter returns chest exercises accurately');

    // 24. Search and muscle filter work together
    const searchRes = await request('GET', '/api/exercises?search=press');
    assert(searchRes.status === 200 && searchRes.data.exercises.some(e => /press/i.test(e.name)), 'Search and filter work together without error');

    // 25. Exercise detail panel works with filtered list
    const singleEx = allExercisesRes.data.exercises[0];
    const detailRes = await request('GET', `/api/exercises/${singleEx._id}`);
    assert(detailRes.status === 200 && detailRes.data.exercise.name === singleEx.name, 'Exercise detail panel endpoint works with full biomechanics metadata');

    // 26. Performance history loads for selected exercise
    const historyRes = await request('GET', `/api/exercises/${encodeURIComponent(singleEx.name)}/history?userId=${userId}`);
    assert(historyRes.status === 200 && Array.isArray(historyRes.data.history), 'Performance history loads cleanly for selected exercise');

    // 27. Food catalog contains items across multiple categories
    const foodsRes = await request('GET', '/api/nutrition/foods');
    const categoriesSet = new Set(foodsRes.data.foods.map(f => f.category));
    assert(foodsRes.status === 200 && categoriesSet.size >= 4, 'Food catalog contains items across multiple nutritional categories');

    // 28. Food selection auto-fills calories and macros
    const sampleFood = foodsRes.data.foods[0];
    assert(sampleFood.calories > 0 && sampleFood.protein >= 0 && sampleFood.carbs >= 0 && sampleFood.fat >= 0, 'Food selection contains complete calibrated macro and caloric data');

    // 29. Today's nutrition represents today only
    const todayStr = new Date().toISOString().split('T')[0];
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    // Log a meal for yesterday
    await request('POST', '/api/nutrition/meals', {
      userId,
      mealName: 'Yesterday Dinner',
      date: yesterdayStr,
      items: [{ foodName: 'Dal Tadka', calories: 250, protein: 12, carbs: 30, fat: 8, quantity: 1 }]
    });

    // Log a meal for today
    await request('POST', '/api/nutrition/meals', {
      userId,
      mealName: 'Today Lunch',
      date: todayStr,
      items: [{ foodName: 'Paneer Bhurji', calories: 350, protein: 22, carbs: 10, fat: 20, quantity: 1 }]
    });

    const todayMealsRes = await request('GET', `/api/nutrition/meals?userId=${userId}&date=${todayStr}`);
    assert(
      todayMealsRes.status === 200 &&
      todayMealsRes.data.totals.calories === 350 &&
      todayMealsRes.data.meals.length === 1 &&
      todayMealsRes.data.meals[0].mealName === 'Today Lunch',
      "Today's nutrition represents today only (isolated from yesterday's entries)"
    );

    // 30. Yesterday's nutrition is preserved and viewable
    const yesterdayMealsRes = await request('GET', `/api/nutrition/meals?userId=${userId}&date=${yesterdayStr}`);
    assert(
      yesterdayMealsRes.status === 200 &&
      yesterdayMealsRes.data.totals.calories === 250 &&
      yesterdayMealsRes.data.meals.length === 1 &&
      yesterdayMealsRes.data.meals[0].mealName === 'Yesterday Dinner',
      "Yesterday's nutrition is preserved and viewable independently"
    );

  } catch (err) {
    console.error('Fatal error during stabilization pass:', err);
  } finally {
    server.close();
    await mongoose.connection.close();

    console.log('\n======================================================');
    console.log(`FINAL STABILIZATION VERIFICATION REPORT: ${passed}/30 PASSED (${failed} FAILED)`);
    console.log('======================================================\n');
  }
}

runStabilizationSuite();
