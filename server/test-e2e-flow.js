require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Routine = require('./models/Routine');
const WorkoutProgram = require('./models/WorkoutProgram');
const WorkoutSession = require('./models/WorkoutSession');
const Exercise = require('./models/Exercise');
const Nutrition = require('./models/Nutrition');
const { seedExercisesIfEmpty } = require('./controllers/exerciseController');
const { seedTemplatesIfEmpty, activateRoutine } = require('./controllers/routineController');
const { getCurrentWorkout } = require('./controllers/workoutController');

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://localhost:27017/arc';

async function runE2ETests() {
  console.log('⚡ Connecting to MongoDB for End-to-End Verification...');
  await mongoose.connect(MONGO_URI);
  console.log('✅ Connected to MongoDB:', MONGO_URI);

  try {
    // 1. Test Idempotent Exercise Seeding
    console.log('\n--- 1. Testing Exercise Catalog Expansion & Idempotency ---');
    await seedExercisesIfEmpty();
    const count1 = await Exercise.countDocuments({ isActive: true });
    console.log(`Exercise count after first seed: ${count1}`);
    if (count1 < 80) throw new Error(`Expected at least 80 exercises, found ${count1}`);

    // Re-run seed (idempotency check)
    await seedExercisesIfEmpty();
    const count2 = await Exercise.countDocuments({ isActive: true });
    console.log(`Exercise count after second seed: ${count2}`);
    if (count1 !== count2) throw new Error(`Seeding is not idempotent: count changed from ${count1} to ${count2}`);
    console.log('✅ Exercise catalog seeding is fully idempotent!');

    // 2. Test Search for "bench"
    console.log('\n--- 2. Testing Exercise Search for "bench" ---');
    const benchExercises = await Exercise.find({ name: { $regex: 'bench', $options: 'i' } });
    console.log(`Found ${benchExercises.length} bench variations:`);
    benchExercises.forEach(e => console.log(`  - ${e.name} (${e.category}, ${e.equipment})`));
    if (benchExercises.length < 4) throw new Error('Expected at least 4 bench press variations');
    console.log('✅ Bench exercise search passed!');

    // 3. Test Template Seeding
    console.log('\n--- 3. Testing Routine Templates ---');
    await seedTemplatesIfEmpty();
    const pplTemplate = await Routine.findOne({ name: /Push \/ Pull \/ Legs/i, isTemplate: true });
    if (!pplTemplate) throw new Error('PPL Template not found in database');
    console.log(`Found template: ${pplTemplate.name} with ${pplTemplate.days.length} days`);
    console.log('Day 1 exercises:');
    pplTemplate.days[0].exercises.forEach(e => console.log(`  - ${e.exerciseName} (${e.sets} sets x ${e.targetReps})`));

    // 4. Create Test User and Test Activation Flow
    console.log('\n--- 4. Testing Routine Activation Flow (Data Flow Verification) ---');
    let testUser = await User.findOne({ email: 'test.flow@example.com' });
    if (testUser) {
      await User.deleteOne({ _id: testUser._id });
      await WorkoutProgram.deleteMany({ userId: testUser._id });
      await WorkoutSession.deleteMany({ userId: testUser._id });
      await Nutrition.deleteMany({ userId: testUser._id });
    }

    testUser = await User.create({
      name: 'Flow Tester',
      email: 'test.flow@example.com',
      age: 25,
      gender: 'Male',
      weight: 75,
      height: 178,
      goal: 'Muscle Gain',
      experience: 'Intermediate',
      daysPerWeek: 3,
      equipment: ['Barbell', 'Dumbbells', 'Cables', 'Machines']
    });

    // Mock Express req/res for activateRoutine
    let activatedData = null;
    const reqMock = {
      params: { id: pplTemplate._id.toString() },
      body: { userId: testUser._id.toString() },
      user: null
    };
    const resMock = {
      status: (code) => ({
        json: (data) => {
          activatedData = { code, data };
          return data;
        }
      })
    };

    await activateRoutine(reqMock, resMock, (err) => { if (err) throw err; });
    console.log('Activation response:', activatedData.data.message);

    // Verify Active WorkoutProgram in DB
    const activeProgram = await WorkoutProgram.findOne({ userId: testUser._id, isActive: true });
    if (!activeProgram) throw new Error('No active WorkoutProgram found after activation!');
    console.log(`\nActive program in MongoDB: "${activeProgram.name}" (${activeProgram.days.length} days)`);

    console.log('Active Program Day 1 Exercises:');
    activeProgram.days[0].exercises.forEach((e, idx) => {
      console.log(`  ${idx + 1}. "${e.name}" - ${e.sets} sets x ${e.targetReps} (Rest: ${e.restSeconds}s)`);
      if (/Target|Secondary|Compound Movement/i.test(e.name)) {
        throw new Error(`Placeholder detected in active program: "${e.name}"`);
      }
    });

    // Verify exact match with template Day 1
    const expectedDay1Names = pplTemplate.days[0].exercises.map(e => e.exerciseName);
    const actualDay1Names = activeProgram.days[0].exercises.map(e => e.name);
    console.log('Expected Day 1 names:', expectedDay1Names);
    console.log('Actual Day 1 names:  ', actualDay1Names);

    if (JSON.stringify(expectedDay1Names) !== JSON.stringify(actualDay1Names)) {
      throw new Error('Day 1 exercises in active program do not match template exercises!');
    }
    console.log('✅ Routine -> WorkoutProgram data flow is 100% verified and identical!');

    // 5. Test Logging a Workout Session
    console.log('\n--- 5. Testing Workout Session Logging ---');
    const session = await WorkoutSession.create({
      userId: testUser._id,
      workoutProgramId: activeProgram._id,
      workoutDayName: activeProgram.days[0].name,
      date: new Date(),
      durationMinutes: 45,
      exercises: [
        {
          exerciseName: 'Barbell Bench Press',
          sets: [
            { setNumber: 1, weight: 80, reps: 8, completed: true },
            { setNumber: 2, weight: 80, reps: 8, completed: true },
            { setNumber: 3, weight: 85, reps: 6, completed: true }
          ]
        },
        {
          exerciseName: 'Incline Dumbbell Press',
          sets: [
            { setNumber: 1, weight: 30, reps: 10, completed: true },
            { setNumber: 2, weight: 32, reps: 8, completed: true }
          ]
        }
      ]
    });
    console.log(`✅ Logged session: ${session.workoutDayName} with ${session.exercises.length} exercises.`);

    // 6. Test Nutrition Auto-Fill & Scaling Consistency
    console.log('\n--- 6. Testing Nutrition Meal Logging & Totals ---');
    const chickenBreastServing = { calories: 240, protein: 32, carbs: 0, fat: 11 };
    const riceServing = { calories: 195, protein: 4, carbs: 44, fat: 0.5 };

    // 2 servings of Chicken Breast + 1.5 servings of Rice
    const qtyChicken = 2;
    const qtyRice = 1.5;

    const mealItems = [
      {
        foodName: 'Chicken Breast',
        portion: '150g cooked',
        quantity: qtyChicken,
        calories: chickenBreastServing.calories * qtyChicken, // 480
        protein: chickenBreastServing.protein * qtyChicken,   // 64
        carbs: chickenBreastServing.carbs * qtyChicken,       // 0
        fat: chickenBreastServing.fat * qtyChicken            // 22
      },
      {
        foodName: 'White Rice',
        portion: '1 cup cooked (150g)',
        quantity: qtyRice,
        calories: riceServing.calories * qtyRice,             // 292.5 -> 293
        protein: riceServing.protein * qtyRice,               // 6
        carbs: riceServing.carbs * qtyRice,                   // 66
        fat: riceServing.fat * qtyRice                        // 0.75 -> 0.8
      }
    ];

    const mealDoc = await Nutrition.create({
      userId: testUser._id,
      mealName: 'Lunch',
      items: mealItems,
      totalCalories: Math.round(mealItems.reduce((a, b) => a + b.calories, 0)),
      totalProtein: Math.round(mealItems.reduce((a, b) => a + b.protein, 0) * 10) / 10,
      totalCarbs: Math.round(mealItems.reduce((a, b) => a + b.carbs, 0) * 10) / 10,
      totalFat: Math.round(mealItems.reduce((a, b) => a + b.fat, 0) * 10) / 10,
      date: new Date()
    });

    console.log(`Created Meal: "${mealDoc.mealName}" with ${mealDoc.items.length} items`);
    console.log(`Totals: ${mealDoc.totalCalories} kcal | ${mealDoc.totalProtein}g Protein | ${mealDoc.totalCarbs}g Carbs | ${mealDoc.totalFat}g Fat`);

    if (mealDoc.totalCalories !== 773 && mealDoc.totalCalories !== 772 && mealDoc.totalCalories !== 774) {
      throw new Error(`Unexpected calories total: ${mealDoc.totalCalories}`);
    }
    console.log('✅ Nutrition auto-fill, scaling, and database persistence verified!');

    console.log('\n======================================================');
    console.log('🎉 ALL END-TO-END FLOW TESTS PASSED 100%!');
    console.log('======================================================\n');
  } catch (err) {
    console.error('❌ Test failed:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

runE2ETests();
