const mongoose = require('mongoose');
const User = require('./models/User');
const Exercise = require('./models/Exercise');
const Routine = require('./models/Routine');
const WorkoutSession = require('./models/WorkoutSession');
const PersonalRecord = require('./models/PersonalRecord');
const { generateToken } = require('./middleware/auth');
const { processSessionPRs, calculateEstimated1RM } = require('./services/prService');
const { evaluateExerciseProgression } = require('./services/progressionService');
const { evaluateExerciseSafety, filterWorkoutCandidate } = require('./services/safetyConstraintEngine');
const { findExerciseSubstitute } = require('./services/substitutionService');
const { generateMessMealRecommendation } = require('./services/nutritionService');
const { getUserDataSnapshot } = require('./services/dataQueryService');
const { seedExercisesIfEmpty } = require('./controllers/exerciseController');
const { seedTemplatesIfEmpty } = require('./controllers/routineController');
const dotenv = require('dotenv');

dotenv.config();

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

async function runExpansionTests() {
  console.log('========================================================================');
  console.log('🧪 ARC PLATFORM EXPANSION SUBSYSTEM & SECURITY TEST SUITE');
  console.log('========================================================================\n');

  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/arc';
  await mongoose.connect(mongoUri);
  console.log(`Connected to MongoDB: ${mongoose.connection.host}/${mongoose.connection.name}\n`);

  try {
    // ── 1. AUTHENTICATION & DATA ISOLATION ──
    console.log('--- TEST GROUP 1: Authentication, Password Hashing & Token Verification ---');
    
    // Cleanup any prior test users
    await User.deleteMany({ email: { $in: ['test.auth1@example.com', 'test.auth2@example.com'] } });

    const user1 = await User.create({
      name: 'Auth User One',
      email: 'test.auth1@example.com',
      password: 'SuperPassword123!',
      goal: 'Muscle Gain',
      weight: 80,
      daysPerWeek: 4
    });

    assert(user1._id !== undefined, 'User 1 registered with MongoDB ID');
    assert(user1.password !== 'SuperPassword123!', 'Password is cryptographically hashed with bcrypt');

    const isMatch = await user1.matchPassword('SuperPassword123!');
    assert(isMatch === true, 'Valid password matches hashed password');

    const isWrongMatch = await user1.matchPassword('WrongPassword123!');
    assert(isWrongMatch === false, 'Incorrect password rejected');

    const token = generateToken(user1._id);
    assert(typeof token === 'string' && token.split('.').length === 3, 'Valid signed JWT token generated');

    const user2 = await User.create({
      name: 'Auth User Two',
      email: 'test.auth2@example.com',
      password: 'SecondPassword456!',
      goal: 'Fat Loss',
      weight: 65,
      daysPerWeek: 3
    });

    // Verify duplicate email rejection
    let duplicateRejected = false;
    try {
      await User.create({
        name: 'Duplicate User',
        email: 'test.auth1@example.com',
        password: 'SomePassword123!'
      });
    } catch (e) {
      duplicateRejected = true;
    }
    assert(duplicateRejected, 'Duplicate email registration rejected by database index');

    // ── 2. EXERCISE DATABASE & CATALOG ──
    console.log('\n--- TEST GROUP 2: Exercise Catalog & References ---');
    await seedExercisesIfEmpty();
    const exerciseCount = await Exercise.countDocuments();
    assert(exerciseCount >= 20, `Standard Exercise Catalog loaded (${exerciseCount} exercises found)`);

    const benchPress = await Exercise.findOne({ name: 'Barbell Bench Press' });
    assert(benchPress !== null, 'Found "Barbell Bench Press" in exercise catalog');
    assert(benchPress.category === 'Chest', 'Bench Press category is Chest');
    assert(benchPress.movementPattern === 'Horizontal Push', 'Bench Press movementPattern is Horizontal Push');
    assert(benchPress.contraindications.includes('Acute Shoulder Impingement'), 'Bench Press includes safety contraindications');

    // ── 3. SAVED ROUTINES & TRAINING SPLITS ──
    console.log('\n--- TEST GROUP 3: Saved Routines & Training Splits ---');
    await seedTemplatesIfEmpty();
    const templateCount = await Routine.countDocuments({ isTemplate: true });
    assert(templateCount >= 2, `System routine templates loaded (${templateCount} templates found)`);

    const customRoutine = await Routine.create({
      userId: user1._id,
      name: 'Alex Custom 4-Day Split',
      splitType: 'Upper / Lower',
      daysPerWeek: 4,
      days: [
        {
          dayNumber: 1,
          name: 'Day 1 — Upper Push/Pull',
          exercises: [
            { exerciseName: 'Barbell Bench Press', sets: 4, targetReps: '6-8', restSeconds: 120 },
            { exerciseName: 'Chest-Supported Dumbbell Row', sets: 4, targetReps: '8-10', restSeconds: 90 }
          ]
        }
      ],
      isActive: true
    });
    assert(customRoutine._id !== undefined, 'Created custom user routine');
    assert(customRoutine.days[0].exercises.length === 2, 'Routine contains structured exercise targets');

    // ── 4. PR ENGINE & 1RM CALCULATIONS ──
    console.log('\n--- TEST GROUP 4: PR & 1RM Calculation Engine ---');
    const e1rm1 = calculateEstimated1RM(100, 1);
    assert(e1rm1 === 100, 'Estimated 1RM for 100kg × 1 rep is 100kg');

    const e1rm10 = calculateEstimated1RM(80, 10);
    assert(e1rm10 === 106.7, `Estimated 1RM for 80kg × 10 reps is 106.7kg (actual: ${e1rm10})`);

    // Clean prior PRs for test user
    await PersonalRecord.deleteMany({ userId: user1._id });

    // Session 1: Bench Press 80kg x 8
    const mockSession1 = await WorkoutSession.create({
      userId: user1._id,
      workoutDayName: 'Day 1 — Upper',
      exercises: [{
        exerciseName: 'Barbell Bench Press',
        sets: [
          { setNumber: 1, weight: 80, reps: 8, completed: true },
          { setNumber: 2, weight: 80, reps: 8, completed: true }
        ]
      }]
    });

    const newPRs1 = await processSessionPRs(user1._id, mockSession1._id, mockSession1.exercises);
    assert(newPRs1.length === 1, 'Detected new PR on Session 1 (Initial PR record created)');
    assert(newPRs1[0].exerciseName === 'Barbell Bench Press', 'PR exercise name is Barbell Bench Press');

    const prDoc = await PersonalRecord.findOne({ userId: user1._id, exerciseName: 'Barbell Bench Press' });
    assert(prDoc.heaviestWeightKg === 80, 'PR Heaviest Weight is 80 kg');

    // Session 2: Bench Press 85kg x 8 (Heavier weight -> New PR)
    const mockSession2 = await WorkoutSession.create({
      userId: user1._id,
      workoutDayName: 'Day 1 — Upper',
      exercises: [{
        exerciseName: 'Barbell Bench Press',
        sets: [
          { setNumber: 1, weight: 85, reps: 8, completed: true }
        ]
      }]
    });

    const newPRs2 = await processSessionPRs(user1._id, mockSession2._id, mockSession2.exercises);
    assert(newPRs2.length === 1, 'Detected new Heaviest Weight PR (85 kg) on Session 2');
    
    const updatedPrDoc = await PersonalRecord.findOne({ userId: user1._id, exerciseName: 'Barbell Bench Press' });
    assert(updatedPrDoc.heaviestWeightKg === 85, 'Updated PR record confirms 85 kg');

    // ── 5. ADAPTIVE PROGRESSION ENGINE ──
    console.log('\n--- TEST GROUP 5: Adaptive Double Progression Engine ---');
    // User reached 85kg x 8, 8 on target 6-8 -> Should recommend increasing load
    const progAssessment = await evaluateExerciseProgression(user1._id, 'Barbell Bench Press', '6-8');
    assert(progAssessment.status === 'PROGRESS_LOAD', `Adaptive engine detected PROGRESS_LOAD status (actual: ${progAssessment.status})`);
    assert(progAssessment.suggestedNewLoadKg === 87.5, `Adaptive engine recommends micro-increment to 87.5 kg (actual: ${progAssessment.suggestedNewLoadKg})`);

    // ── 6. DATA QUERY SERVICE ("Ask About My Data") ──
    console.log('\n--- TEST GROUP 6: Data Query Snapshot Engine ---');
    const dataSnapshot = await getUserDataSnapshot(user1._id);
    assert(dataSnapshot.totalWorkoutsAllTime === 2, `Data snapshot counts exactly 2 sessions (actual: ${dataSnapshot.totalWorkoutsAllTime})`);
    assert(dataSnapshot.recentPRs.length === 1, 'Data snapshot includes recent PR record');
    assert(dataSnapshot.recentPRs[0].exercise === 'Barbell Bench Press', 'PR exercise matches Barbell Bench Press');

    // ── 7. HEALTH & SAFETY CONSTRAINT ENGINE ──
    console.log('\n--- TEST GROUP 7: Health & Safety Constraint System ---');
    const healthConstraints = {
      injuries: [{ bodyPart: 'Lower Back', description: 'Lumbar disc herniation L4-L5', restrictedMovements: ['Heavy Axial Loading'] }],
      diagnosedConditions: [{ name: 'Lumbar Disc Herniation', contraindications: ['Axial compression'] }]
    };

    // Test individual exercise safety check
    const squatCheck = evaluateExerciseSafety('Barbell Back Squat', healthConstraints);
    assert(squatCheck.isSafe === false, 'Barbell Back Squat flagged as unsafe for Lumbar Disc Herniation');
    assert(squatCheck.recommendedSubstitute === 'Leg Press', `Contraindicated squat substituted with Leg Press (actual: ${squatCheck.recommendedSubstitute})`);

    const chestSupportedRowCheck = evaluateExerciseSafety('Chest-Supported Dumbbell Row', healthConstraints);
    assert(chestSupportedRowCheck.isSafe === true, 'Chest-Supported Dumbbell Row validated as safe (no axial load)');

    // Test whole workout candidate pre-filtering
    const candidateWorkout = {
      name: 'Test Split',
      days: [
        {
          dayNumber: 1,
          name: 'Leg Day',
          exercises: [
            { name: 'Barbell Back Squat', sets: 4, targetReps: '6-8', restSeconds: 120 },
            { name: 'Romanian Deadlift (RDL)', sets: 3, targetReps: '8-10', restSeconds: 90 }
          ]
        }
      ]
    };

    const filterResult = filterWorkoutCandidate(candidateWorkout, healthConstraints);
    assert(filterResult.modifiedCount >= 1, `Safety filter replaced ${filterResult.modifiedCount} contraindicated exercise(s) before returning`);
    assert(filterResult.workout.days[0].exercises[0].name === 'Leg Press', 'Workout day 1 exercise 1 automatically substituted with Leg Press');

    // ── 8. EXERCISE SUBSTITUTION ENGINE ──
    console.log('\n--- TEST GROUP 8: In-Session Exercise Substitution ---');
    const subResult = await findExerciseSubstitute({
      currentExerciseName: 'Barbell Bench Press',
      availableEquipment: ['Dumbbell', 'Bodyweight'],
      healthConstraints: null,
      userGoal: 'Muscle Gain'
    });
    assert(subResult.success === true, 'Exercise substitution found alternative');
    assert(subResult.substituteName === 'Incline Dumbbell Press' || subResult.substituteName === 'Dumbbell Bench Press', `Substituted Bench Press with ${subResult.substituteName}`);

    // ── 9. NUTRITION / COLLEGE MESS ASSISTANT ──
    console.log('\n--- TEST GROUP 9: Nutrition & College Mess Assistant ---');
    const messResult = generateMessMealRecommendation({
      availableFoods: ['Rice', 'Dal', 'Paneer', 'Curd', 'Eggs'],
      userWeightKg: 80,
      userGoal: 'Muscle Gain',
      dietaryPreference: 'High Protein'
    });
    assert(messResult.success === true, 'Generated mess meal recommendation');
    assert(messResult.mealPlan.items.length === 5, 'Mapped all 5 provided mess food items');
    assert(messResult.mealPlan.estimatedTotals.proteinGrams >= 35, `Calculated protein total (${messResult.mealPlan.estimatedTotals.proteinGrams}g) meets meal target`);
    assert(messResult.actionableTips.length >= 2, 'Provided actionable cafeteria portion tips');

    // Clean up test records
    await User.deleteMany({ email: { $in: ['test.auth1@example.com', 'test.auth2@example.com'] } });
    await Routine.deleteMany({ userId: user1._id });
    await WorkoutSession.deleteMany({ userId: user1._id });
    await PersonalRecord.deleteMany({ userId: user1._id });

    console.log('\n========================================================================');
    console.log(`EXPANSION TESTS COMPLETE: ${passed} Passed, ${failed} Failed`);
    console.log('========================================================================');

    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('Test Suite Exception:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

runExpansionTests();
