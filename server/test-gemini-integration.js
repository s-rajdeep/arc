const mongoose = require('mongoose');
const http = require('http');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const Routine = require('./models/Routine');
const WorkoutProgram = require('./models/WorkoutProgram');
const geminiProvider = require('./services/providers/geminiProvider');
const llmProvider = require('./services/providers/llmProvider');
const { getWorkoutGenerationContext, generateWorkoutCandidates } = require('./services/workoutGenerationService');
const { filterWorkoutCandidate } = require('./services/safetyConstraintEngine');

async function runGeminiIntegrationTests() {
  console.log('\n======================================================');
  console.log('🧪 RUNNING GEMINI INTEGRATION & SECURITY TEST SUITE');
  console.log('======================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message, details = null) {
    if (condition) {
      console.log(`  ✓ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${message}`);
      if (details) console.error('    Details:', details);
      failed++;
    }
  }

  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/arc';
  await mongoose.connect(mongoUri);
  console.log(`Connected to MongoDB for Gemini Integration tests.\n`);

  try {
    // 1. Environment Variable Detection without leaking
    console.log('--- Test 1: Gemini Environment Variable & Provider Security ---');
    const rawEnvKey = process.env.GEMINI_API_KEY;
    assert(rawEnvKey !== undefined, 'process.env.GEMINI_API_KEY is defined in server environment');
    assert(rawEnvKey.length > 0, 'GEMINI_API_KEY environment variable is present');
    
    // Check placeholder handling
    const isConfigured = geminiProvider.isConfigured();
    console.log(`  Note: geminiProvider.isConfigured() = ${isConfigured} (Evaluated safely)`);
    assert(typeof isConfigured === 'boolean', 'geminiProvider.isConfigured() returns boolean');

    // 2. Active Routine > Profile Precedence in Context Resolution
    console.log('\n--- Test 2: Active Routine > Profile Precedence ---');
    const testUsername = `gemini_test_${Date.now()}`;
    const testUser = await User.create({
      name: 'Gemini Tester',
      username: testUsername,
      email: `${testUsername}@example.com`,
      password: 'Password123!',
      goal: 'Fat Loss',
      experience: 'Beginner',
      daysPerWeek: 5,
      equipment: ['Dumbbells', 'Bench'],
      healthConstraints: {
        lowerBack: true,
        shoulder: true,
        medicalConditions: ['Lumbar Disc Sensitivity']
      }
    });

    // Profile context resolution when NO active routine
    const profileContext = await getWorkoutGenerationContext(testUser._id);
    assert(profileContext.source === 'PROFILE', 'Context resolves to PROFILE when no active routine exists');
    assert(profileContext.daysPerWeek === 5, 'Profile context preserves user daysPerWeek (5)');
    assert(profileContext.healthConstraints.lowerBack === true, 'Profile context preserves health constraints');

    // Now create and activate a 3-Day PPL Routine
    const testRoutine = await Routine.create({
      userId: testUser._id,
      name: '3-Day Strength PPL',
      splitType: 'Push / Pull / Legs',
      daysPerWeek: 3,
      isActive: true,
      days: [
        { dayNumber: 1, name: 'Day 1 — Push Power', targetMuscleGroups: ['Chest', 'Shoulders', 'Triceps'], exercises: [] },
        { dayNumber: 2, name: 'Day 2 — Pull Power', targetMuscleGroups: ['Back', 'Biceps'], exercises: [] },
        { dayNumber: 3, name: 'Day 3 — Legs & Abs', targetMuscleGroups: ['Legs', 'Core'], exercises: [] }
      ]
    });
    await User.findByIdAndUpdate(testUser._id, { activeRoutineId: testRoutine._id });

    // Active Routine context resolution
    const routineContext = await getWorkoutGenerationContext(testUser._id);
    assert(routineContext.source === 'ACTIVE_ROUTINE', 'Context resolves to ACTIVE_ROUTINE when active routine is present');
    assert(routineContext.daysPerWeek === 3, 'ACTIVE_ROUTINE overrides Profile daysPerWeek (3 days instead of 5)');
    assert(routineContext.routineName === '3-Day Strength PPL', 'Active routine name is preserved');
    assert(routineContext.days.length === 3, 'Active routine 3 days structure preserved');

    // 3. 3-Candidate Workout Generation
    console.log('\n--- Test 3: 3-Candidate Workout Generation ---');
    const candidates = await generateWorkoutCandidates(testUser._id, { seed: 42 });
    assert(Array.isArray(candidates) && candidates.length === 3, 'Generates exactly 3 distinct candidate options');

    const [opt1, opt2, opt3] = candidates;
    assert(opt1.optionId === 'balanced' && /balanced/i.test(opt1.label), 'Option 1 is Balanced');
    assert(opt2.optionId === 'strength' && /strength/i.test(opt2.label), 'Option 2 is Strength-Biased');
    assert(opt3.optionId === 'hypertrophy' && /hypertrophy/i.test(opt3.label), 'Option 3 is Hypertrophy-Biased');

    // Check that candidates respect the active routine's 3 days
    assert(opt1.program.days.length === 3, 'Option 1 maintains Active Routine day count (3 days)');
    assert(opt2.program.days.length === 3, 'Option 2 maintains Active Routine day count (3 days)');
    assert(opt3.program.days.length === 3, 'Option 3 maintains Active Routine day count (3 days)');

    // 4. Health / Safety Constraint Enforcement
    console.log('\n--- Test 4: Health & Safety Constraint Enforcement ---');
    // User has lowerBack = true and shoulder = true
    const allExercises = [
      ...opt1.program.days.flatMap(d => d.exercises.map(e => e.name)),
      ...opt2.program.days.flatMap(d => d.exercises.map(e => e.name)),
      ...opt3.program.days.flatMap(d => d.exercises.map(e => e.name))
    ];
    const hasSpinalAxialCompression = allExercises.some(name => /barbell back squat|conventional barbell deadlift/i.test(name));
    assert(!hasSpinalAxialCompression, 'Contraindicated heavy spinal loading movements are excluded or substituted');

    // 5. Realistic Gym Ordering & Exercise Attributes
    console.log('\n--- Test 5: Realistic Session Structure & Parameters ---');
    for (const cand of candidates) {
      for (const day of cand.program.days) {
        assert(day.exercises.length >= 3, `Day "${day.name}" has realistic exercise volume (found ${day.exercises.length} exercises)`);
        for (const ex of day.exercises) {
          assert(ex.name && ex.name.trim().length > 0, `Exercise has non-empty name: ${ex.name}`);
          assert(ex.sets >= 1 && ex.sets <= 20, `Exercise "${ex.name}" has valid sets (${ex.sets})`);
          assert(typeof ex.targetReps === 'string' && ex.targetReps.length > 0, `Exercise "${ex.name}" has target reps: ${ex.targetReps}`);
          assert(typeof ex.restSeconds === 'number' && ex.restSeconds > 0, `Exercise "${ex.name}" has rest seconds: ${ex.restSeconds}`);
        }
      }
    }

    // Clean up test records
    await Routine.deleteMany({ userId: testUser._id });
    await WorkoutProgram.deleteMany({ userId: testUser._id });
    await User.findByIdAndDelete(testUser._id);

  } catch (err) {
    console.error('Fatal error during Gemini integration tests:', err);
    failed++;
  } finally {
    await mongoose.connection.close();
    console.log('\n======================================================');
    console.log(`GEMINI INTEGRATION TEST REPORT: ${passed} PASSED, ${failed} FAILED`);
    console.log('======================================================\n');
  }
}

runGeminiIntegrationTests();
