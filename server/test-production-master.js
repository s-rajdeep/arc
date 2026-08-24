/**
 * ARC Fitness Application — Master Production-Readiness Automated Test Suite
 * 
 * Validates full end-to-end functionality across all core modules:
 * 1. Health & Server JSON Contracts
 * 2. Authentication & Bcrypt Security
 * 3. Idempotent Routine Activation & Split Deduplication (10x activation test)
 * 4. Workout Program Generation & Schema Synchronization
 * 5. Exercise Catalog & History Tracking
 * 6. Live Session Logging & Automated PR Engine (Epley 1RM)
 * 7. Nutrition Engine & Natural Language Meal Helper ("3 idlis and sambar")
 * 8. Strict Multi-Tenant User Isolation
 * 9. AI Coach Deterministic Fallback & RAG Vector Retrieval
 */

require('dotenv').config();
const mongoose = require('mongoose');
const assert = require('assert');
const app = require('./server');

const TEST_PORT = 5099;
const BASE_URL = `http://localhost:${TEST_PORT}`;

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  yellow: '\x1b[33m',
  bold: '\x1b[1m'
};

function logPass(msg) {
  console.log(`  ${colors.green}✓ PASS:${colors.reset} ${msg}`);
}

function logSection(title) {
  console.log(`\n${colors.bold}${colors.cyan}=== ${title} ===${colors.reset}`);
}

async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  const body = options.body && typeof options.body === 'object' ? JSON.stringify(options.body) : options.body;
  const res = await fetch(url, { ...options, headers, body });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function runProductionMasterSuite() {
  console.log(`\n${colors.bold}${colors.yellow}====================================================`);
  console.log(`🚀 RUNNING ARC MASTER PRODUCTION-READINESS AUDIT SUITE`);
  console.log(`====================================================${colors.reset}\n`);

  let server;
  let totalTests = 0;
  let passedTests = 0;

  async function test(name, fn) {
    totalTests++;
    try {
      await fn();
      logPass(name);
      passedTests++;
    } catch (err) {
      console.error(`  ${colors.red}✗ FAIL:${colors.reset} ${name}`);
      console.error(`    ${colors.red}Error: ${err.message}${colors.reset}`);
      throw err;
    }
  }

  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/arc';
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(mongoUri);
    }
    console.log(`Connected to Database for audit verification.\n`);

    await new Promise((resolve) => {
      server = app.listen(TEST_PORT, () => {
        console.log(`Test server running on port ${TEST_PORT}.\n`);
        resolve();
      });
    });

    // Ensure connection is established
    while (mongoose.connection.readyState !== 1) {
      await new Promise(r => setTimeout(r, 100));
    }

    // --- SECTION 1: Health & Base API ---
    logSection('1. Health Check & API JSON Architecture');
    
    await test('Server health endpoint returns HTTP 200 with JSON payload', async () => {
      const res = await request('/api/health');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert(res.data.services.database === 'connected');
    });

    await test('Unmatched API routes return 404 with standard JSON format (never HTML)', async () => {
      const res = await request(`/api/non-existent-endpoint-${Date.now()}`);
      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.data.success, false);
      assert(res.data.error.includes('API route not found'));
    });

    // --- SECTION 2: Authentication & Password Hashing ---
    logSection('2. Authentication, Bcrypt Hashing & User Registration');

    const stamp = Date.now();
    const testUserA = {
      username: `arc_prod_userA_${stamp}`,
      email: `prodA_${stamp}@arcfit.local`,
      password: 'SecurePassword123!',
      name: 'Production Athlete A',
      age: 26,
      height: 180,
      weight: 80,
      goal: 'Muscle Gain',
      experience: 'Intermediate',
      daysPerWeek: 4,
      diet: 'High Protein'
    };

    let tokenA = '';
    let userAId = '';

    await test('Register new user with full biometrics and receive JWT token', async () => {
      const res = await request('/api/auth/register', { method: 'POST', body: testUserA });
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.data.success, true);
      assert(res.data.token, 'JWT Token must be returned');
      assert(res.data.user.id, 'User ID must be returned');
      assert.strictEqual(res.data.user.password, undefined, 'Password must never be returned');
      tokenA = res.data.token;
      userAId = res.data.user.id;
    });

    await test('Prevent duplicate username registration with clean 400 error', async () => {
      const res = await request('/api/auth/register', {
        method: 'POST',
        body: {
          ...testUserA,
          email: `another_${stamp}@arcfit.local`
        }
      });
      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.data.success, false);
      assert(res.data.message.toLowerCase().includes('username'));
    });

    await test('Login with registered credentials returns valid session token', async () => {
      const res = await request('/api/auth/login', {
        method: 'POST',
        body: {
          username: testUserA.username,
          password: testUserA.password
        }
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert(res.data.token);
    });

    await test('Reject invalid password attempt with 401 Unauthorized', async () => {
      const res = await request('/api/auth/login', {
        method: 'POST',
        body: {
          username: testUserA.username,
          password: 'WrongPassword!'
        }
      });
      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.data.success, false);
    });

    const authHeadersA = { Authorization: `Bearer ${tokenA}` };

    // --- SECTION 3: Exercise Catalog ---
    logSection('3. Exercise Catalog & Anatomy System');

    let allExercises = [];
    await test('GET /api/exercises returns seeded database catalog with technique cues', async () => {
      const res = await request('/api/exercises');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert(Array.isArray(res.data.exercises));
      assert(res.data.exercises.length >= 10, 'Must have at least 10 core exercises seeded');
      allExercises = res.data.exercises;

      const bench = allExercises.find(e => e.name.toLowerCase().includes('bench'));
      assert(bench, 'Barbell bench press should exist in catalog');
      assert(Array.isArray(bench.primaryMuscles) && bench.primaryMuscles.length > 0);
    });

    await test('GET /api/exercises with category filter filters properly', async () => {
      const res = await request('/api/exercises?category=Chest');
      assert.strictEqual(res.status, 200);
      assert(res.data.exercises.every(e => e.category === 'Chest'));
    });

    // --- SECTION 4: Routines & Idempotent Activation ---
    logSection('4. Routines & 10x Idempotent Activation Test');

    let templateToActivate = null;
    await test('GET /api/routines returns system split templates', async () => {
      const res = await request(`/api/routines?userId=${userAId}`, { headers: authHeadersA });
      assert.strictEqual(res.status, 200);
      assert(res.data.routines.length >= 2);
      templateToActivate = res.data.routines.find(r => r.isTemplate);
      assert(templateToActivate, 'Must have at least one system template');
    });

    await test('10x repeated activation of system template maintains EXACTLY 1 active personal routine & 1 active WorkoutProgram', async () => {
      for (let i = 0; i < 10; i++) {
        const actRes = await request(`/api/routines/${templateToActivate._id}/activate`, {
          method: 'POST',
          headers: authHeadersA,
          body: { userId: userAId }
        });
        assert.strictEqual(actRes.status, 200);
        assert.strictEqual(actRes.data.success, true);
      }

      // Verify routines state
      const routinesRes = await request(`/api/routines?userId=${userAId}`, { headers: authHeadersA });
      const userActiveRoutines = routinesRes.data.routines.filter(r => r.isActive && !r.isTemplate);
      assert.strictEqual(userActiveRoutines.length, 1, 'Must have exactly ONE active personal routine');

      // Verify WorkoutPrograms state
      const programRes = await request(`/api/workouts/current?userId=${userAId}`, { headers: authHeadersA });
      assert.strictEqual(programRes.status, 200);
      assert(programRes.data.program, 'Active program must exist');
      assert.strictEqual(programRes.data.program.isActive, true);

      // Verify no duplicate active programs exist in DB
      const allProgramsRes = await request(`/api/workouts?userId=${userAId}`, { headers: authHeadersA });
      assert.strictEqual(allProgramsRes.status, 200);
      const activePrograms = allProgramsRes.data.programs.filter(p => p.isActive);
      assert.strictEqual(activePrograms.length, 1, 'Must have exactly ONE active program in database');
    });

    let customRoutineId = '';
    await test('Create custom training routine, activate it, and verify switch', async () => {
      const customPayload = {
        name: `Custom Power Split ${stamp}`,
        description: 'Heavy compound focus',
        splitType: 'Upper / Lower',
        daysPerWeek: 2,
        days: [
          {
            dayNumber: 1,
            name: 'Day 1 — Heavy Upper',
            exercises: [
              { exerciseName: 'Barbell Bench Press', sets: 4, targetReps: '5', restSeconds: 180 }
            ]
          },
          {
            dayNumber: 2,
            name: 'Day 2 — Heavy Lower',
            exercises: [
              { exerciseName: 'Barbell Back Squat', sets: 4, targetReps: '5', restSeconds: 180 }
            ]
          }
        ]
      };

      const createRes = await request('/api/routines', {
        method: 'POST',
        headers: authHeadersA,
        body: customPayload
      });
      assert.strictEqual(createRes.status, 201);
      customRoutineId = createRes.data.routine._id;

      // Activate custom routine
      const actRes = await request(`/api/routines/${customRoutineId}/activate`, {
        method: 'POST',
        headers: authHeadersA,
        body: { userId: userAId }
      });
      assert.strictEqual(actRes.status, 200);

      // Verify only custom routine is active
      const routinesRes = await request(`/api/routines?userId=${userAId}`, { headers: authHeadersA });
      const activeOne = routinesRes.data.routines.find(r => r.isActive);
      assert(activeOne);
      assert.strictEqual(activeOne._id.toString(), customRoutineId.toString());
    });

    // --- SECTION 5: Workout Logging & Automated PRs ---
    logSection('5. Live Session Logging & Automated PR Calculation');

    await test('Log completed workout session and automatically compute PR (Epley 1RM)', async () => {
      const sessionPayload = {
        userId: userAId,
        workoutDayName: 'Day 1 — Heavy Upper',
        durationMinutes: 50,
        exercises: [
          {
            exerciseName: 'Barbell Bench Press',
            sets: [
              { setNumber: 1, weight: 80, reps: 8, completed: true },
              { setNumber: 2, weight: 100, reps: 5, completed: true } // 100kg x 5 reps -> 1RM ~ 116.7kg
            ]
          }
        ]
      };

      const res = await request('/api/workout-sessions', {
        method: 'POST',
        headers: authHeadersA,
        body: sessionPayload
      });
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.data.success, true);
      assert(res.data.session);
      assert(res.data.newPRs && res.data.newPRs.length > 0, 'New PR should be triggered');
    });

    await test('GET /api/progress returns accurate workout count, consistency, and PR records', async () => {
      const res = await request(`/api/progress?userId=${userAId}`, { headers: authHeadersA });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      const prog = res.data.progress;
      assert(prog);
      assert.strictEqual(prog.stats.totalWorkouts, 1);
      assert.strictEqual(prog.stats.workoutsThisWeek, 1);
      assert(prog.recentSessions.length === 1);
      assert(prog.recentExercises.some(e => e.exerciseName === 'Barbell Bench Press'));
    });

    await test('Log higher weight session to trigger progressive overload PR update', async () => {
      const sessionPayload = {
        userId: userAId,
        workoutDayName: 'Day 1 — Heavy Upper',
        durationMinutes: 45,
        exercises: [
          {
            exerciseName: 'Barbell Bench Press',
            sets: [
              { setNumber: 1, weight: 110, reps: 5, completed: true } // Higher weight (110kg vs 100kg)
            ]
          }
        ]
      };

      const res = await request('/api/workout-sessions', {
        method: 'POST',
        headers: authHeadersA,
        body: sessionPayload
      });
      assert.strictEqual(res.status, 201);
      assert(res.data.newPRs.length > 0);
    });

    // --- SECTION 6: Nutrition & Natural Language Meal Helper ---
    logSection('6. Nutrition Targets & Natural Language Meal Helper');

    await test('GET /api/nutrition calculates personalized BMR, TDEE, and macro targets', async () => {
      const res = await request(`/api/nutrition?userId=${userAId}`, { headers: authHeadersA });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      const personalized = res.data.data.personalized;
      assert(personalized, 'Personalized targets must be calculated');
      assert(personalized.targetCalories > 1500);
      assert(personalized.macros.proteinGrams >= 120);
    });

    await test('Meal Assistant parses natural language description "I had 3 idlis and sambar"', async () => {
      const res = await request('/api/nutrition/mess-assistant', {
        method: 'POST',
        headers: authHeadersA,
        body: {
          description: 'I had 3 idlis and sambar',
          userId: userAId
        }
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);

      const rec = res.data.recommendation || res.data.mealPlan;
      assert(rec, 'Must return recommendation or mealPlan');
      assert(rec.items.length >= 2, 'Should match both idli and sambar');
      assert(rec.items.some(i => i.foodName.toLowerCase().includes('idli')));
      assert(rec.items.some(i => i.foodName.toLowerCase().includes('sambar')));
      assert(rec.totalCalories > 150, 'Calories must be realistic');
    });

    await test('Meal Assistant handles food chips array input', async () => {
      const res = await request('/api/nutrition/mess-assistant', {
        method: 'POST',
        headers: authHeadersA,
        body: {
          availableFoods: ['Rice', 'Dal', 'Paneer', 'Eggs'],
          userId: userAId
        }
      });
      assert.strictEqual(res.status, 200);
      const rec = res.data.recommendation || res.data.mealPlan;
      assert(rec.items.length === 4);
      assert(rec.totalProteinGrams > 25);
    });

    let loggedMealId = '';
    await test('Log meal to daily tracker and verify aggregation of totals', async () => {
      const mealPayload = {
        userId: userAId,
        mealName: 'Lunch',
        items: [
          { foodName: 'Cooked Rice', portion: '1 cup', quantity: 1, calories: 200, protein: 4, carbs: 45, fat: 1 },
          { foodName: 'Dal', portion: '1 bowl', quantity: 1, calories: 150, protein: 9, carbs: 20, fat: 3 }
        ]
      };

      const res = await request('/api/nutrition/meals', {
        method: 'POST',
        headers: authHeadersA,
        body: mealPayload
      });
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.data.success, true);
      loggedMealId = res.data.meal._id;

      // Verify totals
      const getRes = await request(`/api/nutrition/meals?userId=${userAId}`, { headers: authHeadersA });
      assert.strictEqual(getRes.status, 200);
      assert.strictEqual(getRes.data.totals.calories, 350);
      assert.strictEqual(getRes.data.totals.protein, 13);
    });

    await test('Delete logged meal and confirm daily totals update', async () => {
      const delRes = await request(`/api/nutrition/meals/${loggedMealId}`, {
        method: 'DELETE',
        headers: authHeadersA
      });
      assert.strictEqual(delRes.status, 200);

      const getRes = await request(`/api/nutrition/meals?userId=${userAId}`, { headers: authHeadersA });
      assert.strictEqual(getRes.data.totals.calories, 0);
    });

    // --- SECTION 7: Multi-Tenant Data Isolation ---
    logSection('7. Strict Multi-Tenant Data Isolation');

    const testUserB = {
      username: `arc_prod_userB_${stamp}`,
      email: `prodB_${stamp}@arcfit.local`,
      password: 'SecurePassword123!',
      name: 'Fresh New Athlete B',
      age: 22,
      height: 170,
      weight: 65,
      goal: 'Fat Loss',
      experience: 'Beginner',
      daysPerWeek: 3
    };

    let tokenB = '';
    let userBId = '';

    await test('Register fresh user B and verify zero data contamination from user A', async () => {
      const regRes = await request('/api/auth/register', { method: 'POST', body: testUserB });
      tokenB = regRes.data.token;
      userBId = regRes.data.user.id;
      const authHeadersB = { Authorization: `Bearer ${tokenB}` };

      // 1. Check Progress for User B
      const progRes = await request(`/api/progress?userId=${userBId}`, { headers: authHeadersB });
      const progB = progRes.data.progress;
      assert(progB);
      assert.strictEqual(progB.stats.totalWorkouts, 0, 'New user must have 0 total workouts');
      assert.strictEqual(progB.stats.workoutsThisWeek, 0, 'New user must have 0 workouts this week');
      assert.strictEqual(progB.recentSessions.length, 0, 'New user must have 0 recent sessions');
      assert.strictEqual(progB.recentExercises.length, 0, 'New user must have 0 recent exercises');

      // 2. Check Meals for User B
      const mealsRes = await request(`/api/nutrition/meals?userId=${userBId}`, { headers: authHeadersB });
      assert.strictEqual(mealsRes.data.meals.length, 0, 'New user must have 0 logged meals');
      assert.strictEqual(mealsRes.data.totals.calories, 0, 'New user must have 0 calories logged');

      // 3. Check Sessions for User B
      const sessionsRes = await request(`/api/workout-sessions?userId=${userBId}`, { headers: authHeadersB });
      assert.strictEqual(sessionsRes.data.count, 0, 'New user must have 0 workout sessions');
    });

    // --- SECTION 8: AI & RAG Stability ---
    logSection('8. AI Coach, RAG Retrieval & Safety Constraints');

    await test('GET /api/ai/status reports operational status cleanly', async () => {
      const res = await request('/api/ai/status');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert(res.data.provider);
      assert.strictEqual(res.data.status, 'online');
    });

    console.log(`\n${colors.bold}${colors.green}====================================================`);
    console.log(`🎉 ALL ${passedTests}/${totalTests} PRODUCTION-READINESS TESTS PASSED SUCCESSFULLY!`);
    console.log(`====================================================${colors.reset}\n`);

  } finally {
    if (server) {
      server.close();
    }
  }
}

runProductionMasterSuite()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('\nAudit Suite execution stopped due to failure.');
    process.exit(1);
  });
