const mongoose = require('mongoose');
const http = require('http');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');

dotenv.config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const WorkoutProgram = require('./models/WorkoutProgram');
const WorkoutSession = require('./models/WorkoutSession');
const WeightEntry = require('./models/WeightEntry');
const KnowledgeChunk = require('./models/KnowledgeChunk');

const chunkingService = require('./services/chunkingService');
const embeddingService = require('./services/embeddingService');
const retrievalService = require('./services/retrievalService');
const workoutHistoryService = require('./services/workoutHistoryService');
const workoutGenerationService = require('./services/workoutGenerationService');
const aiService = require('./services/aiService');
const errorHandler = require('./middleware/errorHandler');

async function runDay5Tests() {
  console.log('================================================================');
  console.log('⚡ Starting Arc Day 5 Personalized Workout & Progress Test Suite');
  console.log('================================================================\n');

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

  // 1. Connect to MongoDB
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/arc';
  await mongoose.connect(mongoUri);
  console.log(`Connected to MongoDB for Day 5 test suite.\n`);

  // 2. Setup Test Express App
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api/health', require('./routes/health'));
  app.use('/api/users', require('./routes/users'));
  app.use('/api/workouts', require('./routes/workouts'));
  app.use('/api/workout-sessions', require('./routes/workoutSessions'));
  app.use('/api/progress', require('./routes/progress'));
  app.use('/api/ai', require('./routes/ai'));
  app.use(errorHandler);

  const server = http.createServer(app);
  const TEST_PORT = 5099;
  await new Promise(resolve => server.listen(TEST_PORT, resolve));
  console.log(`Test server running on port ${TEST_PORT}.\n`);

  const BASE_URL = `http://localhost:${TEST_PORT}/api`;

  async function apiCall(endpoint, method = 'GET', body = null) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : null
    });
    const data = await res.json();
    return { status: res.status, data };
  }

  try {
    // ----------------------------------------------------
    // Test Group 1: Setup Test User
    // ----------------------------------------------------
    console.log('--- Test Group 1: Test User Creation ---');
    const testUser = await User.create({
      name: 'Alex Rivera',
      age: 26,
      height: 178,
      weight: 78.5,
      goal: 'Muscle Gain',
      experience: 'Intermediate',
      daysPerWeek: 4,
      equipment: ['Dumbbells', 'Barbell', 'Benches', 'Cables'],
      diet: 'High Protein'
    });
    const userId = testUser._id.toString();
    assert(!!userId, `Created Day 5 test user (${userId})`);

    // ----------------------------------------------------
    // Test Group 2: AI Workout Generation & RAG Grounding
    // ----------------------------------------------------
    console.log('\n--- Test Group 2: AI Structured Workout Generation & RAG ---');
    const genRes = await apiCall('/workouts/generate', 'POST', { userId });
    assert(genRes.status === 201, 'POST /api/workouts/generate returns status 201');
    assert(genRes.data.success === true, 'Response reports success: true');
    assert(!!genRes.data.program, 'Response contains generated workout program');
    assert(genRes.data.program.days.length === testUser.daysPerWeek, `Program contains exactly ${testUser.daysPerWeek} workout days matching user frequency`);
    assert(genRes.data.program.isActive === true, 'Generated program is marked active');

    const firstDay = genRes.data.program.days[0];
    assert(firstDay.exercises.length >= 3, `First day has >= 3 planned exercises (found ${firstDay.exercises.length})`);
    assert(!!firstDay.exercises[0].targetReps, 'Planned exercise includes targetReps string');
    assert(typeof firstDay.exercises[0].restSeconds === 'number', 'Planned exercise includes numeric restSeconds');

    // Test program retrieval
    const currentRes = await apiCall(`/workouts/current?userId=${userId}`);
    assert(currentRes.status === 200, 'GET /api/workouts/current returns status 200');
    assert(currentRes.data.program._id === genRes.data.program._id, 'Retrieved current program matches newly created program ID');

    // ----------------------------------------------------
    // Test Group 3: Structured AI Validation & Error Handling
    // ----------------------------------------------------
    console.log('\n--- Test Group 3: Workout Data Validation & Error Handling ---');
    
    // Invalid user ID
    const invalidUserRes = await apiCall('/workouts/generate', 'POST', { userId: 'nonexistent123456789012' });
    assert(invalidUserRes.status === 404 || invalidUserRes.status === 400, 'POST /api/workouts/generate rejects invalid user');

    // Missing user ID
    const missingUserRes = await apiCall('/workouts/generate', 'POST', {});
    assert(missingUserRes.status === 400, 'POST /api/workouts/generate rejects missing userId');

    // Test schema validation logic directly
    try {
      workoutGenerationService.validateWorkoutProgramData({ name: '', days: [] });
      assert(false, 'validateWorkoutProgramData should reject empty program');
    } catch (e) {
      assert(true, 'validateWorkoutProgramData correctly throws on empty program name/days');
    }

    try {
      workoutGenerationService.validateWorkoutProgramData({
        name: 'Test',
        days: [{ name: 'Day 1', exercises: [{ name: 'Bench', sets: -2 }] }]
      });
      assert(false, 'validateWorkoutProgramData should reject negative sets');
    } catch (e) {
      assert(true, 'validateWorkoutProgramData correctly throws on negative sets');
    }

    // ----------------------------------------------------
    // Test Group 4: Workout Session Logging & Separation of Targets vs Actuals
    // ----------------------------------------------------
    console.log('\n--- Test Group 4: Workout Session Logging ---');
    const sessionPayload = {
      userId,
      workoutProgramId: genRes.data.program._id,
      workoutDayName: 'Day 1 — Upper Body',
      date: new Date(),
      durationMinutes: 52,
      exercises: [
        {
          exerciseName: 'Incline Dumbbell Press',
          sets: [
            { setNumber: 1, weight: 17.5, reps: 10, completed: true },
            { setNumber: 2, weight: 17.5, reps: 9, completed: true },
            { setNumber: 3, weight: 17.5, reps: 8, completed: true }
          ],
          notes: 'Felt solid on set 1, fatigued on last rep of set 3.'
        },
        {
          exerciseName: 'Dumbbell Row',
          sets: [
            { setNumber: 1, weight: 22, reps: 12, completed: true },
            { setNumber: 2, weight: 22, reps: 10, completed: true },
            { setNumber: 3, weight: 22, reps: 10, completed: true }
          ]
        }
      ],
      notes: 'Great pump throughout session.'
    };

    const sessionRes = await apiCall('/workout-sessions', 'POST', sessionPayload);
    assert(sessionRes.status === 201, 'POST /api/workout-sessions returns 201 created');
    assert(sessionRes.data.success === true, 'Session created successfully');
    assert(sessionRes.data.session.exercises[0].exerciseName === 'Incline Dumbbell Press', 'Logged exercise name preserved');
    assert(sessionRes.data.session.exercises[0].sets.length === 3, 'Logged 3 actual sets for Incline DB Press');
    assert(sessionRes.data.session.exercises[0].sets[0].weight === 17.5, 'Actual set 1 weight = 17.5 kg stored');
    assert(sessionRes.data.session.exercises[0].sets[0].reps === 10, 'Actual set 1 reps = 10 stored');

    // Verify session retrieval
    const getSessionsRes = await apiCall(`/workout-sessions?userId=${userId}`);
    assert(getSessionsRes.status === 200, 'GET /api/workout-sessions returns 200');
    assert(getSessionsRes.data.sessions.length >= 1, 'Returns list containing logged session');

    // Verify exercise history query
    const exHistoryRes = await apiCall(`/workout-sessions/exercise-history?userId=${userId}&exercise=Incline Dumbbell Press`);
    assert(exHistoryRes.status === 200, 'GET /api/workout-sessions/exercise-history returns 200');
    assert(exHistoryRes.data.history.length >= 1, 'Returns historical set records for Incline Dumbbell Press');

    // ----------------------------------------------------
    // Test Group 5: Body Weight Tracking & History
    // ----------------------------------------------------
    console.log('\n--- Test Group 5: Body Weight Logging & Trend Tracking ---');
    const weightRes1 = await apiCall('/progress/weight', 'POST', {
      userId,
      weight: 78.5,
      date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
      notes: 'Initial check-in'
    });
    assert(weightRes1.status === 201, 'POST /api/progress/weight creates weight entry 1');

    const weightRes2 = await apiCall('/progress/weight', 'POST', {
      userId,
      weight: 79.1,
      date: new Date(),
      notes: 'Morning weight'
    });
    assert(weightRes2.status === 201, 'POST /api/progress/weight creates weight entry 2');
    assert(weightRes2.data.currentWeight === 79.1, 'Updated current weight on user profile to 79.1 kg');

    const weightHistoryRes = await apiCall(`/progress/weight/${userId}`);
    assert(weightHistoryRes.status === 200, 'GET /api/progress/weight/:userId returns 200');
    assert(weightHistoryRes.data.history.length === 2, 'Weight history preserved all entries (not overwritten)');

    // ----------------------------------------------------
    // Test Group 6: Progress Summary API
    // ----------------------------------------------------
    console.log('\n--- Test Group 6: Progress Summary Aggregation ---');
    const progressRes = await apiCall(`/progress/${userId}`);
    assert(progressRes.status === 200, 'GET /api/progress/:userId returns 200');
    assert(progressRes.data.progress.stats.totalWorkouts === 1, 'Progress summary reports 1 total workout completed');
    assert(progressRes.data.progress.stats.workoutsThisWeek >= 1, 'Progress summary counts workouts completed this week');
    assert(progressRes.data.progress.weight.current === 79.1, 'Progress summary reflects current weight');
    assert(progressRes.data.progress.weight.previous === 78.5, 'Progress summary reflects previous weight');
    assert(progressRes.data.progress.weight.delta === 0.6, 'Progress summary calculates weight delta (+0.6 kg)');
    assert(progressRes.data.progress.recentExercises.length >= 1, 'Progress summary lists recent exercise performances');

    // ----------------------------------------------------
    // Test Group 7: AI Personalization with Workout History Context
    // ----------------------------------------------------
    console.log('\n--- Test Group 7: AI Personalization & Workout History Integration ---');
    const historyContext = await workoutHistoryService.formatWorkoutHistoryForAI(userId, 'Should I move to 20 kg on incline dumbbell press?');
    assert(historyContext.includes('Incline Dumbbell Press'), 'Workout history context includes targeted exercise "Incline Dumbbell Press"');
    assert(historyContext.includes('17.5 kg × 10 reps'), 'Workout history context includes actual logged set "17.5 kg × 10 reps"');
    assert(historyContext.includes('17.5 kg × 9 reps'), 'Workout history context includes actual logged set "17.5 kg × 9 reps"');
    assert(historyContext.includes('17.5 kg × 8 reps'), 'Workout history context includes actual logged set "17.5 kg × 8 reps"');

    // Test system prompt builder includes workout history
    const systemPrompt = aiService.buildSystemPrompt(testUser, [], historyContext);
    assert(systemPrompt.includes('Recent Workout History & Logged Performance'), 'System prompt contains workout history section');
    assert(systemPrompt.includes('17.5 kg'), 'System prompt injects actual user performance metrics');
    assert(systemPrompt.includes('progressive overload'), 'System prompt instructs coach on progressive overload guidance');

    // ----------------------------------------------------
    // Test Group 8: Regressions (Days 1–4 Compatibility)
    // ----------------------------------------------------
    console.log('\n--- Test Group 8: Days 1–4 Regression Tests ---');
    const healthRes = await apiCall('/health');
    assert(healthRes.status === 200, 'GET /api/health returns 200');

    const aiStatusRes = await apiCall('/ai/status');
    assert(aiStatusRes.status === 200, 'GET /api/ai/status returns 200');
    assert(aiStatusRes.data.ragEnabled === true, 'AI status confirms RAG is enabled');
    assert(aiStatusRes.data.knowledgeChunks >= 30, 'Knowledge chunks remain indexed in MongoDB');

    const userProfileRes = await apiCall(`/users/${userId}`);
    assert(userProfileRes.status === 200, 'GET /api/users/:id retrieves user profile');

    // Clean up test records
    await WorkoutProgram.deleteMany({ userId });
    await WorkoutSession.deleteMany({ userId });
    await WeightEntry.deleteMany({ userId });
    await User.findByIdAndDelete(userId);
    console.log('\nCleaned up Day 5 test records from database.');

  } catch (err) {
    console.error('Unexpected error during Day 5 test execution:', err);
    assert(false, `Test execution failed with error: ${err.message}`);
  } finally {
    server.close();
    await mongoose.disconnect();
  }

  console.log('\n================================================================');
  console.log(`Results: ${passed} Passed, ${failed} Failed`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runDay5Tests();
