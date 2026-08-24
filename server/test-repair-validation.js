/**
 * Arc Comprehensive Repair & Polish Validation Test Suite
 * 
 * Verifies all 15 known issues and key workflows:
 * 1. API Contract (guaranteed JSON responses, never HTML).
 * 2. Nutrition & Meal Tracking CRUD & Macro summation.
 * 3. Custom Routine Creation with exercise array, sets, reps, and rest intervals.
 * 4. Exercise catalog & exercise history stats (heaviest weight, 1RM, volume).
 * 5. User Ownership & Data Isolation.
 * 6. Health & Safety Constraints Filtering.
 * 7. AI Coach & Status Reporting.
 */

const mongoose = require('mongoose');
const http = require('http');
const dotenv = require('dotenv');
dotenv.config();

const app = require('./server');
const User = require('./models/User');
const Routine = require('./models/Routine');
const Exercise = require('./models/Exercise');
const Nutrition = require('./models/Nutrition');
const WorkoutSession = require('./models/WorkoutSession');

const TEST_PORT = 5096;
let server;

async function runValidationTests() {
  console.log('======================================================');
  console.log('⚡ Starting Arc Repair & Product Polish Test Suite');
  console.log('======================================================\n');

  // Connect MongoDB
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/arc';
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(mongoUri);
  }
  console.log('Connected to MongoDB.\n');

  // Start test server
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(TEST_PORT, resolve));
  console.log(`Validation test server running on port ${TEST_PORT}.\n`);

  const BASE_URL = `http://localhost:${TEST_PORT}/api`;

  async function apiCall(endpoint, method = 'GET', body = null, token = null) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : null
    });

    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      console.error(`FAILED to parse JSON from ${endpoint} (Status ${res.status}):\n${text}`);
      throw new Error(`Server returned non-JSON response on ${endpoint}: ${text.slice(0, 100)}`);
    }

    return { status: res.status, data };
  }

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    // ----------------------------------------------------
    // Test Group 1: API Response Contract & JSON Guarantees
    // ----------------------------------------------------
    console.log('--- Test Group 1: API Contract & Routing JSON Guarantees ---');
    const healthRes = await apiCall('/health');
    assert(healthRes.status === 200 && healthRes.data.status === 'ok', 'GET /api/health returns 200 JSON');

    const notFoundRes = await apiCall('/non-existent-route-xyz');
    assert(notFoundRes.status === 404 && notFoundRes.data.success === false, 'GET /api/non-existent-route returns 404 JSON with success: false (NEVER HTML)');
    assert(notFoundRes.data.error.includes('route not found'), '404 JSON error contains clear route not found message');

    // ----------------------------------------------------
    // Test Group 2: User Account, Health Constraints & Auth
    // ----------------------------------------------------
    console.log('\n--- Test Group 2: Account Lifecycle & Health Constraints ---');
    const testEmail = `test_athlete_${Date.now()}@example.com`;
    const regRes = await apiCall('/auth/register', 'POST', {
      name: 'Jordan Sparks',
      email: testEmail,
      password: 'Password123!',
      age: 27,
      height: 180,
      weight: 80,
      goal: 'Muscle Gain',
      experience: 'Intermediate',
      daysPerWeek: 4,
      diet: 'High Protein'
    });

    assert(regRes.status === 201 && regRes.data.success === true, 'POST /api/auth/register creates user account');
    const userJordan = regRes.data.user;
    const tokenJordan = regRes.data.token;
    assert(!!tokenJordan, 'Register returns JWT authentication token');

    // Update Health Constraints
    const healthConstraintRes = await apiCall('/auth/health-constraints', 'PUT', {
      userId: userJordan._id,
      healthConstraints: {
        injuries: [{ bodyPart: 'Shoulder', description: 'Impingement precaution' }],
        medicalConditions: ['Hypertension'],
        doctorClearance: true
      }
    }, tokenJordan);

    assert(healthConstraintRes.status === 200 && healthConstraintRes.data.success === true, 'PUT /api/auth/health-constraints updates health safety rules');
    assert(healthConstraintRes.data.healthConstraints.injuries[0].bodyPart === 'Shoulder', 'Persisted injury constraint verified in MongoDB');

    // ----------------------------------------------------
    // Test Group 3: Nutrition & Meal Tracking System
    // ----------------------------------------------------
    console.log('\n--- Test Group 3: Nutrition & Meal Logging Persistence ---');
    const nutritionOverview = await apiCall(`/nutrition?userId=${userJordan._id}`);
    assert(nutritionOverview.status === 200 && nutritionOverview.data.success === true, 'GET /api/nutrition returns personalized macro targets');
    assert(nutritionOverview.data.data.personalized.targetCalories > 2000, 'Calculated caloric target is tailored to user profile');

    // Log Breakfast Meal
    const mealPayload = {
      userId: userJordan._id,
      mealName: 'Breakfast',
      items: [
        { foodName: 'Eggs (Whole)', portion: '2 boiled eggs', quantity: 2, calories: 145, protein: 13, carbs: 1, fat: 10, category: 'Protein' },
        { foodName: 'Oats', portion: '50g dry', quantity: 1, calories: 190, protein: 7, carbs: 33, fat: 3.5, category: 'Carbs' }
      ]
    };

    const logMealRes = await apiCall('/nutrition/meals', 'POST', mealPayload, tokenJordan);
    assert(logMealRes.status === 201 && logMealRes.data.success === true, 'POST /api/nutrition/meals persists meal in MongoDB');
    assert(logMealRes.data.meal.totalCalories === 480, `Meal total calories calculated correctly (${logMealRes.data.meal.totalCalories} kcal)`);
    assert(logMealRes.data.meal.totalProtein === 33, `Meal total protein calculated correctly (${logMealRes.data.meal.totalProtein}g)`);
    const savedMealId = logMealRes.data.meal._id;

    // Get Meals for User
    const getMealsRes = await apiCall(`/nutrition/meals?userId=${userJordan._id}`, 'GET', null, tokenJordan);
    assert(getMealsRes.status === 200 && getMealsRes.data.count >= 1, 'GET /api/nutrition/meals retrieves logged meals');
    assert(getMealsRes.data.totals.calories === 480, 'Daily totals calories accurately aggregated');
    assert(getMealsRes.data.totals.protein === 33, 'Daily totals protein accurately aggregated');

    // Delete Meal
    const delMealRes = await apiCall(`/nutrition/meals/${savedMealId}`, 'DELETE', { userId: userJordan._id }, tokenJordan);
    assert(delMealRes.status === 200 && delMealRes.data.success === true, 'DELETE /api/nutrition/meals/:id removes meal log cleanly');

    // ----------------------------------------------------
    // Test Group 4: Exercise Catalog & Performance History
    // ----------------------------------------------------
    console.log('\n--- Test Group 4: Exercise Catalog & History Analytics ---');
    const catalogRes = await apiCall('/exercises');
    assert(catalogRes.status === 200 && catalogRes.data.count >= 20, `GET /api/exercises returns full catalog (${catalogRes.data.count} exercises)`);

    // Log a workout session to create history for Barbell Bench Press
    const sessionRes = await apiCall('/workout-sessions', 'POST', {
      userId: userJordan._id,
      workoutDayName: 'Push Day 1',
      durationMinutes: 45,
      exercises: [
        {
          exerciseName: 'Barbell Bench Press',
          sets: [
            { setNumber: 1, weight: 80, reps: 8, completed: true },
            { setNumber: 2, weight: 85, reps: 6, completed: true }
          ]
        }
      ]
    }, tokenJordan);

    assert(sessionRes.status === 201, 'POST /api/workout-sessions logs exercise sets');

    // Retrieve exercise history
    const exHistRes = await apiCall(`/exercises/Barbell%20Bench%20Press/history?userId=${userJordan._id}`, 'GET', null, tokenJordan);
    assert(exHistRes.status === 200 && exHistRes.data.success === true, 'GET /api/exercises/:id/history returns performance analytics');
    assert(exHistRes.data.stats.heaviestWeightKg === 85, 'Heaviest weight accurately detected (85 kg)');
    assert(exHistRes.data.stats.bestEstimated1RMKg > 95, 'Epley estimated 1RM accurately calculated');

    // ----------------------------------------------------
    // Test Group 5: Custom Routine & Split Builder
    // ----------------------------------------------------
    console.log('\n--- Test Group 5: Custom Routine Builder Workflow ---');
    const routinePayload = {
      userId: userJordan._id,
      name: 'Jordan 3-Day Hypertrophy Split',
      description: 'Custom customized push pull legs program',
      splitType: 'Push / Pull / Legs',
      daysPerWeek: 3,
      isActive: true,
      days: [
        {
          dayNumber: 1,
          name: 'Day 1 — Heavy Push',
          exercises: [
            { exerciseName: 'Barbell Bench Press', sets: 4, targetReps: '6-8', restSeconds: 120 },
            { exerciseName: 'Incline Dumbbell Press', sets: 3, targetReps: '8-12', restSeconds: 90 }
          ]
        },
        {
          dayNumber: 2,
          name: 'Day 2 — Pull & Biceps',
          exercises: [
            { exerciseName: 'Barbell Row', sets: 4, targetReps: '8-10', restSeconds: 90 },
            { exerciseName: 'Lat Pulldown', sets: 3, targetReps: '10-12', restSeconds: 75 }
          ]
        },
        {
          dayNumber: 3,
          name: 'Day 3 — Legs & Calves',
          exercises: [
            { exerciseName: 'Barbell Back Squat', sets: 4, targetReps: '6-8', restSeconds: 120 },
            { exerciseName: 'Romanian Deadlift', sets: 3, targetReps: '8-10', restSeconds: 90 }
          ]
        }
      ]
    };

    const createRoutineRes = await apiCall('/routines', 'POST', routinePayload, tokenJordan);
    assert(createRoutineRes.status === 201 && createRoutineRes.data.success === true, 'POST /api/routines creates custom multi-day routine');
    const routineId = createRoutineRes.data.routine._id;

    const getRoutinesRes = await apiCall(`/routines?userId=${userJordan._id}`, 'GET', null, tokenJordan);
    assert(getRoutinesRes.status === 200 && getRoutinesRes.data.routines.length >= 1, 'GET /api/routines lists user custom routine');

    const duplicateRes = await apiCall(`/routines/${routineId}/duplicate`, 'POST', { userId: userJordan._id }, tokenJordan);
    assert(duplicateRes.status === 201 && duplicateRes.data.success === true, 'POST /api/routines/:id/duplicate duplicates routine');

    // ----------------------------------------------------
    // Test Group 6: Data Isolation & User Ownership
    // ----------------------------------------------------
    console.log('\n--- Test Group 6: Security & User Data Isolation ---');
    const user2Email = `user2_${Date.now()}@example.com`;
    const reg2Res = await apiCall('/auth/register', 'POST', {
      name: 'Unrelated User',
      email: user2Email,
      password: 'Password123!'
    });
    const user2 = reg2Res.data.user;
    const tokenUser2 = reg2Res.data.token;

    // User 2 tries to delete User 1's routine
    const unauthorizedDelRoutine = await apiCall(`/routines/${routineId}`, 'DELETE', { userId: user2._id }, tokenUser2);
    assert(unauthorizedDelRoutine.status === 403, 'DELETE /api/routines/:id denies User 2 from deleting User 1 routine (403)');

    // ----------------------------------------------------
    // Test Group 7: AI Status & RAG Reporting
    // ----------------------------------------------------
    console.log('\n--- Test Group 7: AI & RAG Subsystem Status ---');
    const aiStatusRes = await apiCall('/ai/status');
    assert(aiStatusRes.status === 200 && aiStatusRes.data.service === 'Arc AI Coach', 'GET /api/ai/status returns AI subsystem status');
    assert(aiStatusRes.data.ragEnabled === true, 'RAG vector retrieval is enabled');
    assert(aiStatusRes.data.knowledgeChunksIndexed >= 30, 'Active knowledge chunk index verified');

    // Clean up test users
    await User.deleteMany({ _id: { $in: [userJordan._id, user2._id] } });
    await Routine.deleteMany({ userId: { $in: [userJordan._id, user2._id] } });
    await Nutrition.deleteMany({ userId: { $in: [userJordan._id, user2._id] } });
    await WorkoutSession.deleteMany({ userId: { $in: [userJordan._id, user2._id] } });

    console.log('\n======================================================');
    console.log(`Validation Results: ${passed} Passed, ${failed} Failed`);
    console.log('======================================================\n');
  } catch (err) {
    console.error('Validation test runner error:', err);
    failed++;
  } finally {
    if (server) {
      server.close();
    }
  }

  process.exit(failed > 0 ? 1 : 0);
}

runValidationTests();
