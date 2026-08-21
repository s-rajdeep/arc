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

async function runComprehensiveAudit() {
  console.log('========================================================================');
  console.log('🔍 ARC COMPREHENSIVE DAY 1–5 AUDIT, INTEGRATION & STABILITY TEST SUITE');
  console.log('========================================================================\n');

  let passed = 0;
  let failed = 0;
  const issues = [];

  function assert(condition, message, errorDetail = null) {
    if (condition) {
      console.log(`✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${message}`);
      failed++;
      if (errorDetail) issues.push({ message, errorDetail });
    }
  }

  // Connect to MongoDB
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/arc';
  await mongoose.connect(mongoUri);
  console.log(`Connected to MongoDB: ${mongoose.connection.host}/${mongoose.connection.name}\n`);

  // Start Express Test App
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
  const AUDIT_PORT = 5097;
  await new Promise(resolve => server.listen(AUDIT_PORT, resolve));
  console.log(`Audit Test Server running on port ${AUDIT_PORT}.\n`);

  const BASE_URL = `http://localhost:${AUDIT_PORT}/api`;

  async function apiCall(endpoint, method = 'GET', body = null) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : null
    });
    let data;
    try {
      data = await res.json();
    } catch (e) {
      data = { rawText: await res.text() };
    }
    return { status: res.status, data };
  }

  try {
    // ----------------------------------------------------
    // AUDIT PART 2: DAY 1 FOUNDATION
    // ----------------------------------------------------
    console.log('--- AUDIT PART 2: Day 1 Foundation ---');
    const healthRes = await apiCall('/health');
    assert(healthRes.status === 200, 'GET /api/health returns HTTP 200');
    assert(healthRes.data.status === 'ok', 'Health endpoint reports status: ok');
    assert(!!healthRes.data.timestamp, 'Health endpoint includes valid ISO timestamp');

    // ----------------------------------------------------
    // AUDIT PART 3: DAY 2 USER PROFILE LIFECYCLE & VALIDATION
    // ----------------------------------------------------
    console.log('\n--- AUDIT PART 3: Day 2 User Profile Lifecycle ---');
    
    // Create Profile
    const createProfileRes = await apiCall('/users', 'POST', {
      name: 'Audit User 1',
      age: 28,
      height: 180,
      weight: 75,
      goal: 'Muscle Gain',
      experience: 'Intermediate',
      daysPerWeek: 4,
      equipment: ['Dumbbells', 'Barbell', 'Full Gym'],
      diet: 'Vegetarian'
    });
    assert(createProfileRes.status === 201, 'POST /api/users creates profile (201)');
    const user1Id = createProfileRes.data._id;
    assert(!!user1Id, `User 1 created with MongoDB ID: ${user1Id}`);

    // Retrieve Profile
    const getUserRes = await apiCall(`/users/${user1Id}`);
    assert(getUserRes.status === 200, 'GET /api/users/:id retrieves profile');
    assert(getUserRes.data.name === 'Audit User 1', 'Retrieved profile preserves name');
    assert(getUserRes.data.diet === 'Vegetarian', 'Retrieved profile preserves diet preference');

    // Update Profile
    const updateProfileRes = await apiCall(`/users/${user1Id}`, 'PUT', {
      name: 'Audit User 1 Updated',
      weight: 76.5,
      goal: 'Strength',
      daysPerWeek: 5
    });
    assert(updateProfileRes.status === 200, 'PUT /api/users/:id updates profile');
    assert(updateProfileRes.data.name === 'Audit User 1 Updated', 'Updated profile name verified');
    assert(updateProfileRes.data.weight === 76.5, 'Updated profile weight verified');
    assert(updateProfileRes.data.daysPerWeek === 5, 'Updated training frequency verified');

    // Server-side validation checks
    const valEmptyName = await apiCall('/users', 'POST', { name: '', age: 25 });
    assert(valEmptyName.status === 400, 'Backend validation rejects empty name');

    const valNegWeight = await apiCall('/users', 'POST', { name: 'Invalid Weight', weight: -10 });
    assert(valNegWeight.status === 400, 'Backend validation rejects negative weight');

    const valInvalidAge = await apiCall('/users', 'POST', { name: 'Invalid Age', age: 8 });
    assert(valInvalidAge.status === 400, 'Backend validation rejects age < 13');

    const valInvalidDays = await apiCall('/users', 'POST', { name: 'Invalid Days', daysPerWeek: 12 });
    assert(valInvalidDays.status === 400, 'Backend validation rejects training days > 7');

    const valNonExistentUser = await apiCall('/users/660000000000000000000099');
    assert(valNonExistentUser.status === 404, 'GET /api/users/:id returns 404 for non-existent user');

    // ----------------------------------------------------
    // AUDIT PART 4: DAY 3 AI COACH & SECURITY
    // ----------------------------------------------------
    console.log('\n--- AUDIT PART 4: Day 3 AI Coach & Security ---');
    const aiStatusRes = await apiCall('/ai/status');
    assert(aiStatusRes.status === 200, 'GET /api/ai/status returns 200');
    assert(aiStatusRes.data.ragEnabled === true, 'AI status confirms RAG enabled');
    assert(aiStatusRes.data.knowledgeChunks >= 30, `AI status reports ${aiStatusRes.data.knowledgeChunks} indexed chunks`);

    // Input validation
    const emptyChatRes = await apiCall('/ai/chat', 'POST', { userId: user1Id, message: '   ' });
    assert(emptyChatRes.status === 400, 'POST /api/ai/chat rejects empty message');

    const missingUserChatRes = await apiCall('/ai/chat', 'POST', { message: 'Hello' });
    assert(missingUserChatRes.status === 400, 'POST /api/ai/chat rejects missing userId');

    const invalidUserChatRes = await apiCall('/ai/chat', 'POST', { userId: '660000000000000000000099', message: 'Hello' });
    assert(invalidUserChatRes.status === 404, 'POST /api/ai/chat returns 404 for non-existent user');

    // Test prompt engineering & multi-turn history formatting
    const sampleHistory = [
      { role: 'user', content: 'What should I eat post workout?' },
      { role: 'assistant', content: 'Consume 20-40g protein and carbohydrates within 2 hours.' },
      { role: 'user', content: 'What if I am vegetarian?' }
    ];
    const formattedHistory = aiService.formatConversationHistory(sampleHistory);
    assert(formattedHistory.length === 3, 'Conversation history windows multi-turn messages correctly');
    assert(formattedHistory[2].content === 'What if I am vegetarian?', 'Preserves last follow-up question context');

    // ----------------------------------------------------
    // AUDIT PART 5 & 6: DAY 4 RAG RETRIEVAL BENCHMARKS
    // ----------------------------------------------------
    console.log('\n--- AUDIT PARTS 5 & 6: Day 4 RAG Knowledge & Retrieval Benchmarks ---');
    
    // Benchmark Query A: Progressive Overload
    const retA = await retrievalService.retrieveRelevantKnowledge('What is progressive overload?', { topK: 3, threshold: 0.2 });
    assert(retA.length > 0, 'Test A: "What is progressive overload?" returns matching chunks');
    assert(retA[0].topic === 'progressive_overload' || retA[0].title.includes('Progressive Overload'), `Test A top match is relevant: ${retA[0]?.title} (Score: ${retA[0]?.similarity.toFixed(3)})`);

    // Benchmark Query B: Protein intake
    const retB = await retrievalService.retrieveRelevantKnowledge('How much protein should I eat?', { topK: 3, threshold: 0.2 });
    assert(retB.length > 0, 'Test B: "How much protein should I eat?" returns matching chunks');
    assert(retB[0].topic === 'protein' || retB[0].category === 'nutrition', `Test B top match is relevant: ${retB[0]?.title} (Score: ${retB[0]?.similarity.toFixed(3)})`);

    // Benchmark Query C: Rest between sets
    const retC = await retrievalService.retrieveRelevantKnowledge('How long should I rest between sets?', { topK: 3, threshold: 0.2 });
    assert(retC.length > 0, 'Test C: "How long should I rest between sets?" returns matching chunks');
    assert(retC[0].topic === 'rest_periods' || retC[0].category === 'training', `Test C top match is relevant: ${retC[0]?.title} (Score: ${retC[0]?.similarity.toFixed(3)})`);

    // Benchmark Query D: Calorie deficit
    const retD = await retrievalService.retrieveRelevantKnowledge('What is a calorie deficit?', { topK: 3, threshold: 0.2 });
    assert(retD.length > 0, 'Test D: "What is a calorie deficit?" returns matching chunks');
    assert(retD[0].topic === 'energy_balance' || retD[0].category === 'nutrition', `Test D top match is relevant: ${retD[0]?.title} (Score: ${retD[0]?.similarity.toFixed(3)})`);

    // Benchmark Query E: Sleep for recovery
    const retE = await retrievalService.retrieveRelevantKnowledge('How important is sleep for recovery?', { topK: 3, threshold: 0.2 });
    assert(retE.length > 0, 'Test E: "How important is sleep for recovery?" returns matching chunks');
    assert(retE[0].topic === 'sleep' || retE[0].category === 'recovery', `Test E top match is relevant: ${retE[0]?.title} (Score: ${retE[0]?.similarity.toFixed(3)})`);

    // Benchmark Query Off-Topic (Part 9)
    const retOff = await retrievalService.retrieveRelevantKnowledge('What is the capital of France?', { topK: 3, threshold: 0.2 });
    assert(retOff.length === 0, 'Part 9: Off-topic query ("What is the capital of France?") returns 0 chunks above threshold');

    // Source Attribution Extraction
    const sources = aiService.extractSourceAttribution(retA);
    assert(sources.length > 0, 'Source attribution extracts unique citations');
    assert(!!sources[0].title && !!sources[0].sourceUrl, 'Source attribution includes document title and verifiable sourceUrl');

    // ----------------------------------------------------
    // AUDIT PARTS 10, 11, 12: DAY 5 WORKOUT GENERATION & PERSISTENCE
    // ----------------------------------------------------
    console.log('\n--- AUDIT PARTS 10, 11, 12: Day 5 Workout Generation & Persistence ---');
    const workoutGenRes = await apiCall('/workouts/generate', 'POST', { userId: user1Id });
    assert(workoutGenRes.status === 201, 'POST /api/workouts/generate returns 201');
    assert(workoutGenRes.data.success === true, 'Generated workout reports success');
    const program1 = workoutGenRes.data.program;
    assert(!!program1 && !!program1._id, 'Workout program created in MongoDB');
    assert(program1.days.length === 5, `Workout days count (${program1.days.length}) matches updated user daysPerWeek (5)`);

    // Verification of structured format
    const sampleDay = program1.days[0];
    assert(!!sampleDay.name && sampleDay.exercises.length >= 3, 'Day contains valid name and >= 3 exercises');
    const sampleEx = sampleDay.exercises[0];
    assert(typeof sampleEx.sets === 'number' && sampleEx.sets >= 1, 'Exercise contains numeric positive sets');
    assert(typeof sampleEx.targetReps === 'string' && sampleEx.targetReps.length > 0, 'Exercise contains targetReps string');
    assert(typeof sampleEx.restSeconds === 'number' && sampleEx.restSeconds >= 0, 'Exercise contains restSeconds');

    // Retrieve active program
    const getProgRes = await apiCall(`/workouts/current?userId=${user1Id}`);
    assert(getProgRes.status === 200, 'GET /api/workouts/current returns 200');
    assert(getProgRes.data.program._id === program1._id, 'Retrieved active program matches generated program ID');

    // ----------------------------------------------------
    // AUDIT PARTS 13, 14: WORKOUT SESSIONS, WEIGHT LOGGING & PROGRESS
    // ----------------------------------------------------
    console.log('\n--- AUDIT PARTS 13 & 14: Workout Sessions & Progress ---');
    
    // Log Completed Session with Actual Sets
    const sessionLogRes = await apiCall('/workout-sessions', 'POST', {
      userId: user1Id,
      workoutProgramId: program1._id,
      workoutDayName: 'Day 1 — Upper Body Strength',
      date: new Date(),
      durationMinutes: 55,
      exercises: [
        {
          exerciseName: 'Incline Dumbbell Press',
          sets: [
            { setNumber: 1, weight: 17.5, reps: 10, completed: true },
            { setNumber: 2, weight: 17.5, reps: 9, completed: true },
            { setNumber: 3, weight: 17.5, reps: 8, completed: true }
          ],
          notes: 'Strong start, slight fatigue on set 3.'
        },
        {
          exerciseName: 'Bent-Over Barbell Row',
          sets: [
            { setNumber: 1, weight: 50, reps: 8, completed: true },
            { setNumber: 2, weight: 50, reps: 8, completed: true },
            { setNumber: 3, weight: 50, reps: 7, completed: true }
          ]
        }
      ]
    });
    assert(sessionLogRes.status === 201, 'POST /api/workout-sessions logs session (201)');
    const loggedSession = sessionLogRes.data.session;
    assert(loggedSession.exercises[0].sets[0].weight === 17.5, 'Actual set 1 weight (17.5 kg) stored');
    assert(loggedSession.exercises[0].sets[0].reps === 10, 'Actual set 1 reps (10 reps) stored');

    // Log Body Weight History
    const wtRes1 = await apiCall('/progress/weight', 'POST', {
      userId: user1Id,
      weight: 75.0,
      date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    });
    assert(wtRes1.status === 201, 'Weight entry 1 logged');

    const wtRes2 = await apiCall('/progress/weight', 'POST', {
      userId: user1Id,
      weight: 76.5,
      date: new Date()
    });
    assert(wtRes2.status === 201, 'Weight entry 2 logged');
    assert(wtRes2.data.currentWeight === 76.5, 'User profile current weight updated');

    // Progress Summary API Verification
    const progressSummaryRes = await apiCall(`/progress/${user1Id}`);
    assert(progressSummaryRes.status === 200, 'GET /api/progress/:userId returns 200');
    const pData = progressSummaryRes.data.progress;
    assert(pData.stats.totalWorkouts === 1, 'Progress summary counts 1 total workout completed');
    assert(pData.weight.current === 76.5, 'Progress summary reflects current weight 76.5 kg');
    assert(pData.weight.previous === 75.0, 'Progress summary reflects previous weight 75.0 kg');
    assert(pData.weight.delta === 1.5, 'Progress summary calculates delta +1.5 kg');
    assert(pData.recentExercises.length >= 1, 'Progress summary lists recent logged exercises');

    // ----------------------------------------------------
    // AUDIT PART 15: WORKOUT HISTORY → AI CONTEXT PIPELINE
    // ----------------------------------------------------
    console.log('\n--- AUDIT PART 15: Workout History → AI Pipeline ---');
    const aiContextForExercise = await workoutHistoryService.formatWorkoutHistoryForAI(
      user1Id,
      'Should I increase weight on incline dumbbell press to 20kg?'
    );
    assert(aiContextForExercise.includes('Incline Dumbbell Press'), 'AI context extracts targeted exercise name');
    assert(aiContextForExercise.includes('17.5 kg × 10 reps'), 'AI context includes set 1 (17.5 kg × 10 reps)');
    assert(aiContextForExercise.includes('17.5 kg × 9 reps'), 'AI context includes set 2 (17.5 kg × 9 reps)');
    assert(aiContextForExercise.includes('17.5 kg × 8 reps'), 'AI context includes set 3 (17.5 kg × 8 reps)');

    // ----------------------------------------------------
    // AUDIT PART 16: DATA ISOLATION (USER A vs USER B)
    // ----------------------------------------------------
    console.log('\n--- AUDIT PART 16: Data Isolation Between Users ---');
    const user2Res = await apiCall('/users', 'POST', {
      name: 'Audit User 2 (Fat Loss)',
      goal: 'Fat Loss',
      weight: 95,
      daysPerWeek: 3
    });
    const user2Id = user2Res.data._id;
    assert(!!user2Id, `Created User 2 (${user2Id})`);

    // Verify User 2 has 0 workouts and empty workout history
    const user2Progress = await apiCall(`/progress/${user2Id}`);
    assert(user2Progress.data.progress.stats.totalWorkouts === 0, 'User 2 has 0 workouts (isolated from User 1)');
    assert(user2Progress.data.progress.recentExercises.length === 0, 'User 2 has 0 exercise logs (no bleed from User 1)');

    const user2AiContext = await workoutHistoryService.formatWorkoutHistoryForAI(user2Id, 'How is my bench?');
    assert(!user2AiContext.includes('Incline Dumbbell Press'), 'User 2 AI context does NOT contain User 1 exercise history');

    // ----------------------------------------------------
    // AUDIT PART 23: COMPLETE REALISTIC USER JOURNEY
    // ----------------------------------------------------
    console.log('\n--- AUDIT PART 23: Complete Realistic End-to-End User Journey ---');
    // Step 1: Create Demo User
    const journeyUserRes = await apiCall('/users', 'POST', {
      name: 'Alex Demo',
      age: 25,
      height: 175,
      weight: 72.0,
      goal: 'Muscle Gain',
      experience: 'Beginner',
      daysPerWeek: 4,
      equipment: ['Dumbbells', 'Barbell', 'Full Gym'],
      diet: 'Vegetarian'
    });
    const jUserId = journeyUserRes.data._id;
    assert(!!jUserId, 'Journey Step 1: Created Alex Demo profile');

    // Step 2: Retrieve Profile
    const jGetProfile = await apiCall(`/users/${jUserId}`);
    assert(jGetProfile.data.name === 'Alex Demo', 'Journey Step 2: Verified profile retrieval');

    // Step 3: RAG Retrieval for User Goal
    const jRagChunks = await retrievalService.retrieveRelevantKnowledge('hypertrophy training volume for beginners', { topK: 3 });
    assert(jRagChunks.length > 0, 'Journey Step 3: Retrieved RAG training science for user goal');

    // Step 4: Generate Personalized Workout
    const jGenWorkout = await apiCall('/workouts/generate', 'POST', { userId: jUserId });
    assert(jGenWorkout.status === 201, 'Journey Step 4: Generated personalized AI workout program');
    assert(jGenWorkout.data.program.days.length === 4, 'Journey Step 4: Workout has exactly 4 scheduled days');

    // Step 5: Start & Log Completed Workout Session
    const jSession = await apiCall('/workout-sessions', 'POST', {
      userId: jUserId,
      workoutProgramId: jGenWorkout.data.program._id,
      workoutDayName: 'Day 1 — Full Body / Push',
      date: new Date(),
      durationMinutes: 48,
      exercises: [
        {
          exerciseName: 'Incline Dumbbell Press',
          sets: [
            { setNumber: 1, weight: 15.0, reps: 12, completed: true },
            { setNumber: 2, weight: 15.0, reps: 12, completed: true },
            { setNumber: 3, weight: 15.0, reps: 11, completed: true }
          ]
        }
      ]
    });
    assert(jSession.status === 201, 'Journey Step 5: Logged completed workout session with set details');

    // Step 6: Log Body Weight Check-in
    const jWeight = await apiCall('/progress/weight', 'POST', {
      userId: jUserId,
      weight: 72.4,
      date: new Date(),
      notes: 'Morning check-in'
    });
    assert(jWeight.status === 201, 'Journey Step 6: Logged new body weight check-in');

    // Step 7: View Progress Analytics
    const jProgress = await apiCall(`/progress/${jUserId}`);
    assert(jProgress.data.progress.stats.totalWorkouts === 1, 'Journey Step 7: Progress reflects 1 completed workout');
    assert(jProgress.data.progress.recentExercises[0].exerciseName === 'Incline Dumbbell Press', 'Journey Step 7: Recent performance lists Incline DB Press');

    // Step 8: AI Progressive Overload Context
    const jAiContext = await workoutHistoryService.formatWorkoutHistoryForAI(jUserId, 'Should I move up in weight on incline dumbbell press?');
    assert(jAiContext.includes('15 kg × 12 reps'), 'Journey Step 8: AI receives logged performance (15 kg × 12 reps)');

    // Clean up audit test records
    await WorkoutProgram.deleteMany({ userId: { $in: [user1Id, user2Id, jUserId] } });
    await WorkoutSession.deleteMany({ userId: { $in: [user1Id, user2Id, jUserId] } });
    await WeightEntry.deleteMany({ userId: { $in: [user1Id, user2Id, jUserId] } });
    await User.deleteMany({ _id: { $in: [user1Id, user2Id, jUserId] } });
    console.log('\nCleaned up all audit test records from database.');

  } catch (err) {
    console.error('Audit encountered unexpected error:', err);
    assert(false, `Audit failed with runtime error: ${err.message}`, err.stack);
  } finally {
    server.close();
    await mongoose.disconnect();
  }

  console.log('\n========================================================================');
  console.log(`AUDIT RESULTS: ${passed} Passed, ${failed} Failed`);
  console.log('========================================================================\n');

  if (failed > 0) {
    console.error('Audit Failures Detail:', JSON.stringify(issues, null, 2));
    process.exit(1);
  }
}

runComprehensiveAudit();
