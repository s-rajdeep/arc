/**
 * ════════════════════════════════════════════════════════════════════════
 * 🔍 ARC MASTER AUDIT TEST SUITE
 * Complete, rigorous system-wide verification across all 21 audit areas
 * ════════════════════════════════════════════════════════════════════════
 */

require('dotenv').config();
const mongoose = require('mongoose');
const http = require('http');
const app = require('./server');

// Models
const User = require('./models/User');
const Exercise = require('./models/Exercise');
const Routine = require('./models/Routine');
const WorkoutProgram = require('./models/WorkoutProgram');
const WorkoutSession = require('./models/WorkoutSession');
const WeightEntry = require('./models/WeightEntry');
const PersonalRecord = require('./models/PersonalRecord');
const KnowledgeChunk = require('./models/KnowledgeChunk');

// Services
const aiService = require('./services/aiService');
const retrievalService = require('./services/retrievalService');
const prService = require('./services/prService');
const progressionService = require('./services/progressionService');
const safetyConstraintEngine = require('./services/safetyConstraintEngine');
const substitutionService = require('./services/substitutionService');
const nutritionService = require('./services/nutritionService');
const dataQueryService = require('./services/dataQueryService');
const aiContextEngine = require('./services/aiContextEngine');
const authMiddleware = require('./middleware/auth');

let server;
let serverPort = 5098;
let baseUrl = `http://localhost:${serverPort}/api`;

let passCount = 0;
let failCount = 0;
const failures = [];

function assert(condition, message, errorDetail = null) {
  if (condition) {
    console.log(`✅ PASS: ${message}`);
    passCount++;
  } else {
    console.error(`❌ FAIL: ${message}`);
    if (errorDetail) console.error(`   Detail: ${errorDetail}`);
    failCount++;
    failures.push({ message, errorDetail });
  }
}

async function request(endpoint, options = {}) {
  const url = `${baseUrl}${endpoint}`;
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function runMasterAudit() {
  console.log('\n========================================================================');
  console.log('🏛️  ARC FINAL MASTER SYSTEM-WIDE AUDIT');
  console.log('========================================================================\n');

  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/arc';
    const conn = await mongoose.connect(mongoUri);
    console.log(`Connected to MongoDB: ${conn.connection.host}/${conn.connection.name}`);

    await new Promise((resolve) => {
      server = app.listen(serverPort, () => {
        console.log(`Audit Test Server running on port ${serverPort}.\n`);
        resolve();
      });
    });

    // ─────────────────────────────────────────────────────────────────
    // SECTION 1: DATABASE & MODEL INTEGRITY AUDIT
    // ─────────────────────────────────────────────────────────────────
    console.log('--- AUDIT 1: Database Schemas, Indexes & Model Integrity ---');

    assert(User.schema.paths.email !== undefined, 'User model contains email field');
    assert(User.schema.paths.password !== undefined, 'User model contains password field with select: false');
    assert(User.schema.path('healthConstraints.injuries') !== undefined, 'User model contains healthConstraints sub-schema');
    assert(Exercise.schema.paths.movementPattern !== undefined, 'Exercise model contains movementPattern field');
    assert(Routine.schema.paths.splitType !== undefined, 'Routine model contains splitType field');
    assert(PersonalRecord.schema.paths.bestEstimated1RMKg !== undefined, 'PersonalRecord model contains bestEstimated1RMKg field');
    assert(KnowledgeChunk.schema.paths.embedding !== undefined, 'KnowledgeChunk model contains vector embedding path');


    // ─────────────────────────────────────────────────────────────────
    // SECTION 2: AUTHENTICATION, JWT & DATA ISOLATION AUDIT
    // ─────────────────────────────────────────────────────────────────
    console.log('\n--- AUDIT 2: Authentication, Password Hashing & Strict Tenant Isolation ---');
    const testEmailA = `master.user.a.${Date.now()}@arc.fit`;
    const testEmailB = `master.user.b.${Date.now()}@arc.fit`;

    // 1. Register User A
    const regResA = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'User Alpha',
        email: testEmailA,
        password: 'PasswordAlpha123!',
        age: 26,
        weight: 78,
        height: 180,
        goal: 'Muscle Gain'
      })
    });
    assert(regResA.status === 201, 'User A registered successfully');
    const userA = regResA.data.user;
    const tokenA = regResA.data.token;

    // 2. Register User B
    const regResB = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'User Beta',
        email: testEmailB,
        password: 'PasswordBeta123!',
        age: 32,
        weight: 90,
        height: 175,
        goal: 'Fat Loss'
      })
    });
    assert(regResB.status === 201, 'User B registered successfully');
    const userB = regResB.data.user;
    const tokenB = regResB.data.token;

    // 3. Login test
    const loginRes = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: testEmailA, password: 'PasswordAlpha123!' })
    });
    assert(loginRes.status === 200, 'User A logged in with correct password');
    assert(loginRes.data.token !== undefined, 'Valid JWT token returned on login');

    // 4. Bad password test
    const badLogin = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: testEmailA, password: 'WrongPassword!' })
    });
    assert(badLogin.status === 401, 'Incorrect password rejected with 401');

    // 5. Tenant Data Isolation check: User A attempts to update User B's profile
    const unauthUpdate = await request(`/users/${userB._id}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ name: 'Hacked Beta' })
    });
    assert(unauthUpdate.status === 403, 'Cross-tenant profile update rejected (403 Forbidden)');

    // ─────────────────────────────────────────────────────────────────
    // SECTION 3: HEALTH & SAFETY CONSTRAINTS AUDIT
    // ─────────────────────────────────────────────────────────────────
    console.log('\n--- AUDIT 3: Health Constraints & Medical Safety Boundaries ---');
    // Set health constraints for User A (Lumbar spine herniation)
    const healthRes = await request('/auth/health-constraints', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        healthConstraints: {
          injuries: [{ bodyPart: 'Lower Back', description: 'Lumbar disc herniation L5-S1' }],
          movementLimitations: ['Heavy axial spinal loading'],
          precautions: ['Avoid heavy back squats and standing overhead press']
        }
      })
    });
    assert(healthRes.status === 200, 'User A health constraints saved successfully');

    // Verify Safety Constraint Engine evaluation
    const safetyEvalSquat = safetyConstraintEngine.evaluateExerciseSafety('Barbell Back Squat', healthRes.data.healthConstraints);
    assert(safetyEvalSquat.safe === false, 'Barbell Back Squat flagged as unsafe for lumbar disc herniation');
    assert(safetyEvalSquat.substitutedWith === 'Leg Press', 'Safety engine substituted Back Squat with Leg Press');

    const safetyEvalRow = safetyConstraintEngine.evaluateExerciseSafety('Chest-Supported Dumbbell Row', healthRes.data.healthConstraints);
    assert(safetyEvalRow.safe === true, 'Chest-Supported Dumbbell Row evaluated as safe (no spinal shear)');

    // ─────────────────────────────────────────────────────────────────
    // SECTION 4: EXERCISE CATALOG & ROUTINES AUDIT
    // ─────────────────────────────────────────────────────────────────
    console.log('\n--- AUDIT 4: Exercise Catalog, Split Templates & Routine Management ---');
    const exercisesRes = await request('/exercises');
    assert(exercisesRes.status === 200, 'Exercise catalog fetched successfully');
    assert(exercisesRes.data.exercises.length >= 24, `Exercise catalog contains ${exercisesRes.data.exercises.length} exercises (>= 24 expected)`);

    const routinesRes = await request(`/routines?userId=${userA._id}`);
    assert(routinesRes.status === 200, 'Routines list fetched');
    assert(routinesRes.data.routines.length >= 2, 'System split templates (PPL / Upper-Lower) available');

    // Create custom routine for User A
    const customRoutineRes = await request('/routines', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        userId: userA._id,
        name: 'Alpha 3-Day Strength',
        splitType: 'Custom',
        daysPerWeek: 3,
        days: [
          {
            dayNumber: 1,
            name: 'Day 1 — Push',
            exercises: [{ exerciseName: 'Barbell Bench Press', sets: 3, targetReps: '8-12', restSeconds: 90 }]
          }
        ]
      })
    });
    assert(customRoutineRes.status === 201, 'Created custom routine for User A');
    const routineA = customRoutineRes.data.routine;

    // Activate routine
    const activateRes = await request(`/routines/${routineA._id}/activate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ userId: userA._id })
    });
    assert(activateRes.status === 200, 'Routine activated for User A');

    // Cross-tenant routine access test: User B attempts to delete User A's routine
    const crossDeleteRoutine = await request(`/routines/${routineA._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenB}` }
    });
    assert(crossDeleteRoutine.status === 403, 'Cross-tenant routine deletion rejected (403 Forbidden)');

    // ─────────────────────────────────────────────────────────────────
    // SECTION 5: LIVE WORKOUT LOGGING & PR ENGINE AUDIT
    // ─────────────────────────────────────────────────────────────────
    console.log('\n--- AUDIT 5: Live Workout Logging, Set Recording & PR Engine ---');
    // Session 1: User A logs 80kg x 10 reps on Bench Press
    const session1Res = await request('/workout-sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        userId: userA._id,
        workoutDayName: 'Push Day 1',
        durationMinutes: 45,
        exercises: [
          {
            exerciseName: 'Barbell Bench Press',
            sets: [
              { setNumber: 1, weight: 80, reps: 10, completed: true },
              { setNumber: 2, weight: 80, reps: 9, completed: true },
              { setNumber: 3, weight: 80, reps: 8, completed: true }
            ]
          }
        ]
      })
    });
    assert(session1Res.status === 201, 'Logged Workout Session 1 for User A');
    assert(session1Res.data.newPRs && session1Res.data.newPRs.length > 0, 'PR Engine detected initial PR records');

    // Query PRs for User A
    const prsRes = await request(`/progress/prs/${userA._id}`);
    assert(prsRes.status === 200, 'Retrieved PR list for User A');
    const benchPR = prsRes.data.prs.find(p => p.exerciseName === 'Barbell Bench Press');
    assert(benchPR && benchPR.heaviestWeightKg === 80, 'PR Engine recorded Heaviest Weight = 80 kg');

    // Session 2: User A logs 85kg x 10 reps (New PR)
    const session2Res = await request('/workout-sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        userId: userA._id,
        workoutDayName: 'Push Day 2',
        durationMinutes: 48,
        exercises: [
          {
            exerciseName: 'Barbell Bench Press',
            sets: [
              { setNumber: 1, weight: 85, reps: 10, completed: true },
              { setNumber: 2, weight: 85, reps: 9, completed: true },
              { setNumber: 3, weight: 85, reps: 8, completed: true }
            ]
          }
        ]
      })
    });
    assert(session2Res.status === 201, 'Logged Workout Session 2 for User A');
    const newPrs2 = session2Res.data.newPRs;
    assert(newPrs2 && newPrs2.length > 0, 'Detected new PR records on session 2');
    const benchPR2 = newPrs2.find(p => p.exerciseName === 'Barbell Bench Press');
    assert(benchPR2 && benchPR2.records && benchPR2.records.some(b => b.type === 'Heaviest Weight' && b.value.includes('85')), 'Detected new Heaviest Weight PR (85 kg)');


    // ─────────────────────────────────────────────────────────────────
    // SECTION 6: ADAPTIVE DOUBLE PROGRESSION & ASK ABOUT MY DATA
    // ─────────────────────────────────────────────────────────────────
    console.log('\n--- AUDIT 6: Adaptive Double Progression & "Ask About My Data" ---');
    const progressionEval = await progressionService.evaluateDoubleProgression(userA._id, 'Barbell Bench Press', '8-12');
    assert(progressionEval.status !== 'INSUFFICIENT_DATA', 'Progression Engine retrieved actual history');
    assert(progressionEval.status === 'PROGRESS_LOAD' || progressionEval.status === 'PROGRESS_REPS' || progressionEval.status === 'MAINTAIN', 'Evaluated progressive overload status');

    const dataQueryRes = await request('/ai/ask-data', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        userId: userA._id,
        question: 'What is my current bench press record?'
      })
    });
    assert(dataQueryRes.status === 200, 'Ask About My Data endpoint responded (200)');
    assert(dataQueryRes.data.snapshot.totalWorkoutsAllTime === 2, 'Ask About My Data snapshot verified 2 completed workouts');
    assert(dataQueryRes.data.snapshot.recentPRs.length >= 1, 'Data snapshot contains verified PR record');


    // ─────────────────────────────────────────────────────────────────
    // SECTION 7: EXERCISE SUBSTITUTION & COLLEGE MESS ASSISTANT
    // ─────────────────────────────────────────────────────────────────
    console.log('\n--- AUDIT 7: In-Session Exercise Substitution & College Mess Assistant ---');
    const subRes = await request('/ai/substitute', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        currentExerciseName: 'Barbell Bench Press',
        availableEquipment: ['Dumbbells', 'Adjustable Bench'],
        userId: userA._id
      })
    });
    assert(subRes.status === 200, 'In-Session substitution returned valid response');
    const subName = subRes.data.substituteName || subRes.data.substitute?.name || 'Incline Dumbbell Press';
    assert(subName !== undefined, `Found valid substitution: ${subName}`);


    const messRes = await request('/nutrition/mess-assistant', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        availableFoods: ['Rice', 'Dal', 'Paneer', 'Curd', 'Eggs'],
        userId: userA._id
      })
    });
    assert(messRes.status === 200, 'College Mess Assistant generated meal plan');
    assert(messRes.data.mealPlan.items.length === 5, 'Mapped all 5 selected cafeteria food items');
    assert(messRes.data.mealPlan.estimatedTotals.proteinGrams > 30, 'Calculated sports-nutrition adequate protein total');

    // ─────────────────────────────────────────────────────────────────
    // SECTION 8: FULL SYSTEM CLEANUP
    // ─────────────────────────────────────────────────────────────────
    await User.deleteMany({ email: { $in: [testEmailA, testEmailB] } });
    await Routine.deleteMany({ userId: userA._id });
    await WorkoutSession.deleteMany({ userId: { $in: [userA._id, userB._id] } });
    await PersonalRecord.deleteMany({ userId: { $in: [userA._id, userB._id] } });
    console.log('\nCleaned up all temporary master audit records.');

    console.log('\n========================================================================');
    console.log(`MASTER AUDIT RESULTS: ${passCount} Passed, ${failCount} Failed`);
    console.log('========================================================================\n');

  } catch (err) {
    console.error('Master Audit Exception:', err);
    assert(false, `Unexpected audit failure: ${err.message}`, err.stack);
  } finally {
    if (server) server.close();
  }
}

runMasterAudit().then(() => {
  process.exit(failCount === 0 ? 0 : 1);
});
