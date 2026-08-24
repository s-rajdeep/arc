/**
 * Arc POST PROD 9 End-to-End Comprehensive Verification Test Suite
 * 
 * Verifies:
 * 1. Exercise Catalog Expansion (all categories, rich metadata, 100% idempotent).
 * 2. Nutrition Catalog Expansion (MongoDB-backed Food collection, standardized macros, 100% idempotent).
 * 3. Routine -> activateRoutine() -> WorkoutProgram -> getCurrentWorkout() exact data flow.
 * 4. Workout Session logging and PR tracking with active program.
 * 5. Nutrition Auto-Fill & Quantity Scaling calculation integrity and meal logging persistence.
 * 6. Responsive API contracts & error safety.
 */

const mongoose = require('mongoose');
const http = require('http');
const dotenv = require('dotenv');
dotenv.config();

const app = require('./server');
const User = require('./models/User');
const Routine = require('./models/Routine');
const Exercise = require('./models/Exercise');
const Food = require('./models/Food');
const Nutrition = require('./models/Nutrition');
const WorkoutProgram = require('./models/WorkoutProgram');
const WorkoutSession = require('./models/WorkoutSession');

const TEST_PORT = 5098;
let server;

async function runPostProd9Verification() {
  console.log('================================================================');
  console.log('⚡ Arc POST PROD 9: Complete End-to-End Verification Test Suite');
  console.log('================================================================\n');

  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/arc';
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(mongoUri);
  }
  console.log('Connected to MongoDB.\n');

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(TEST_PORT, resolve));
  console.log(`Test server running on port ${TEST_PORT}.\n`);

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
      throw new Error(`Server returned non-JSON response on ${endpoint} (Status ${res.status}): ${text.slice(0, 150)}`);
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
    // TEST 1: Exercise Catalog Expansion & Idempotency
    // ----------------------------------------------------
    console.log('--- 1. Testing Exercise Catalog Expansion & Idempotency ---');
    const { seedExercisesIfEmpty } = require('./controllers/exerciseController');
    await seedExercisesIfEmpty();
    await seedExercisesIfEmpty(); // Test repeated run

    const exerciseRes = await apiCall('/exercises');
    assert(exerciseRes.status === 200 && exerciseRes.data.success, 'GET /api/exercises returns 200 JSON');
    const exercises = exerciseRes.data.exercises || [];
    console.log(`Found ${exercises.length} exercises in MongoDB catalog.`);
    assert(exercises.length >= 80, `Exercise database contains comprehensive catalog (${exercises.length} exercises)`);

    const requiredExercises = [
      'Barbell Bench Press', 'Incline Barbell Bench Press', 'Decline Barbell Bench Press',
      'Dumbbell Bench Press', 'Incline Dumbbell Press', 'Decline Dumbbell Press',
      'Machine Chest Press', 'Pec Deck', 'Cable Chest Fly', 'Dumbbell Fly', 'Push Ups', 'Dips',
      'Pull Ups', 'Chin Ups', 'Lat Pulldown', 'Neutral Grip Lat Pulldown', 'Barbell Row',
      'Dumbbell Row', 'Chest Supported Dumbbell Row', 'Seated Cable Row', 'Machine Row',
      'T-Bar Row', 'Single Arm Cable Row', 'Straight Arm Pulldown', 'Conventional Deadlift',
      'Romanian Deadlift', 'Back Extension', 'Seated Dumbbell Shoulder Press', 'Machine Shoulder Press',
      'Barbell Overhead Press', 'Arnold Press', 'Dumbbell Lateral Raise', 'Cable Lateral Raise',
      'Machine Lateral Raise', 'Rear Delt Fly', 'Reverse Pec Deck', 'Face Pull', 'Cable Y Raise',
      'Dumbbell Curl', 'Incline Dumbbell Curl', 'Hammer Curl', 'Preacher Curl', 'EZ-Bar Curl',
      'Barbell Curl', 'Cable Curl', 'Bayesian Cable Curl', 'Concentration Curl', 'Cable Triceps Pushdown',
      'Rope Pushdown', 'EZ-Bar Pushdown', 'Overhead Cable Triceps Extension',
      'Dumbbell Overhead Triceps Extension', 'Skull Crusher', 'Close Grip Bench Press',
      'Barbell Back Squat', 'Front Squat', 'Hack Squat', 'Leg Press', 'Bulgarian Split Squat',
      'Walking Lunges', 'Reverse Lunges', 'Leg Extension', 'Lying Leg Curl', 'Seated Leg Curl',
      'Stiff Leg Deadlift', 'Hip Thrust', 'Glute Bridge', 'Cable Kickback', 'Standing Calf Raise',
      'Seated Calf Raise', 'Cable Crunch', 'Decline Crunch', 'Hanging Leg Raise', 'Knee Raise',
      'Ab Wheel Rollout', 'Plank', 'Side Plank', 'Pallof Press', 'Russian Twist'
    ];

    const exerciseNameSet = new Set(exercises.map(e => e.name.toLowerCase()));
    let missingExercises = [];
    for (const reqName of requiredExercises) {
      if (!exerciseNameSet.has(reqName.toLowerCase())) {
        missingExercises.push(reqName);
      }
    }
    assert(missingExercises.length === 0, `All required gym exercises present in database (Missing: ${missingExercises.join(', ') || 'None'})`);

    // Verify structured metadata on Bench Press
    const bench = exercises.find(e => e.name === 'Barbell Bench Press');
    assert(bench && bench.primaryMuscles?.length > 0 && bench.equipment === 'Barbell' && bench.movementPattern === 'Horizontal Push' && bench.instructions.length > 0, 'Exercise records store rich structured metadata');

    // ----------------------------------------------------
    // TEST 2: Food Database Expansion & Idempotency
    // ----------------------------------------------------
    console.log('\n--- 2. Testing MongoDB Food Database & Idempotency ---');
    const { seedFoodsIfEmpty } = require('./controllers/nutritionController');
    await seedFoodsIfEmpty();
    await seedFoodsIfEmpty(); // Test repeated run

    const foodRes = await apiCall('/nutrition/foods');
    assert(foodRes.status === 200 && foodRes.data.success, 'GET /api/nutrition/foods returns 200 JSON');
    const foods = foodRes.data.foods || [];
    console.log(`Found ${foods.length} foods in MongoDB catalog.`);
    assert(foods.length >= 40, `Food database contains comprehensive food items (${foods.length} foods)`);

    const requiredFoods = [
      'White Rice', 'Brown Rice', 'Basmati Rice', 'Roti / Chapati', 'Paratha', 'Oats', 'Poha', 'Upma',
      'Idli', 'Dosa', 'Masala Dosa', 'Plain Dosa', 'Uttapam', 'Pongal', 'Vada',
      'Dal', 'Moong Dal', 'Toor Dal', 'Chana', 'Rajma', 'Chickpeas', 'Black Chana',
      'Milk', 'Curd / Yogurt', 'Greek Yogurt', 'Paneer', 'Low Fat Paneer', 'Buttermilk',
      'Whole Egg', 'Egg Whites', 'Chicken Breast', 'Chicken Thigh', 'Fish', 'Tuna',
      'Whey Protein', 'Peanut Butter', 'Almonds', 'Cashews', 'Walnuts', 'Banana', 'Apple', 'Mixed Nuts',
      'Biryani', 'Chicken Biryani', 'Vegetable Biryani', 'Kothu Parotta', 'Sambar', 'Rasam', 'Chole', 'Palak Paneer', 'Chicken Curry', 'Vegetable Curry'
    ];

    const foodNameSet = new Set(foods.map(f => f.name.toLowerCase()));
    let missingFoods = [];
    for (const reqFood of requiredFoods) {
      if (!foodNameSet.has(reqFood.toLowerCase())) {
        missingFoods.push(reqFood);
      }
    }
    assert(missingFoods.length === 0, `All required foods present in database (Missing: ${missingFoods.join(', ') || 'None'})`);

    const chickenBreast = foods.find(f => f.name === 'Chicken Breast');
    assert(chickenBreast && chickenBreast.calories === 240 && chickenBreast.protein === 32 && chickenBreast.serving.includes('150g'), 'Chicken Breast has standardized accurate nutritional values (240 kcal, 32g P per 150g)');

    // ----------------------------------------------------
    // TEST 3: User Setup & Active Split -> Workout Program Exact Data-Flow
    // ----------------------------------------------------
    console.log('\n--- 3. Testing Active Split -> WorkoutProgram Data Flow ---');
    const testUser = await User.create({
      name: 'Rohan Sharma',
      email: `rohan_${Date.now()}@example.com`,
      age: 26,
      gender: 'Male',
      height: 178,
      weight: 76,
      goal: 'Muscle Gain',
      experience: 'Intermediate',
      daysPerWeek: 3
    });

    const routinesRes = await apiCall(`/routines?userId=${testUser._id}`);
    assert(routinesRes.status === 200 && routinesRes.data.routines.length > 0, 'GET /api/routines returns available splits');

    const pplRoutine = routinesRes.data.routines.find(r => r.name.includes('Push / Pull / Legs'));
    assert(pplRoutine !== undefined, 'Found Push / Pull / Legs split template');

    // Activate PPL
    const activateRes = await apiCall(`/routines/${pplRoutine._id}/activate`, 'POST', { userId: testUser._id.toString() });
    assert(activateRes.status === 200 && activateRes.data.success, 'POST /api/routines/:id/activate activated PPL split');

    // Query active program via workout controller
    const currentWorkoutRes = await apiCall(`/workouts/current?userId=${testUser._id}`);
    assert(currentWorkoutRes.status === 200 && currentWorkoutRes.data.program !== null, 'GET /api/workouts/current returns active program');

    const currentProgram = currentWorkoutRes.data.program;
    assert(currentProgram.name.includes('Push / Pull / Legs'), `Active program name matches active routine: "${currentProgram.name}"`);

    // Verify Day 1 exercises fidelity
    const day1 = currentProgram.days[0];
    const expectedDay1Names = pplRoutine.days[0].exercises.map(e => e.exerciseName || e.name);
    const actualDay1Names = day1.exercises.map(e => e.name);

    console.log('Expected PPL Day 1 exercises:', expectedDay1Names);
    console.log('Rendered Workout Day 1 exercises:', actualDay1Names);

    assert(JSON.stringify(expectedDay1Names) === JSON.stringify(actualDay1Names), 'Workout Day 1 exercises match EXACTLY the active routine exercises');

    // Check no placeholder names exist anywhere in the program
    let hasPlaceholder = false;
    currentProgram.days.forEach(day => {
      day.exercises.forEach(ex => {
        if (/Target|Secondary|Compound Movement/i.test(ex.name)) {
          hasPlaceholder = true;
        }
      });
    });
    assert(!hasPlaceholder, 'Active workout program contains ZERO placeholder exercise names');

    // ----------------------------------------------------
    // TEST 4: Log Active Workout Session
    // ----------------------------------------------------
    console.log('\n--- 4. Testing Workout Session Execution & Logging ---');
    const logSessionRes = await apiCall('/workout-sessions', 'POST', {
      userId: testUser._id.toString(),
      workoutProgramId: currentProgram._id.toString(),
      workoutDayName: day1.name,
      date: new Date(),
      durationMinutes: 50,
      exercises: [
        {
          exerciseName: 'Barbell Bench Press',
          sets: [
            { setNumber: 1, weight: 85, reps: 8, completed: true },
            { setNumber: 2, weight: 85, reps: 8, completed: true },
            { setNumber: 3, weight: 85, reps: 7, completed: true }
          ]
        },
        {
          exerciseName: 'Incline Dumbbell Press',
          sets: [
            { setNumber: 1, weight: 28, reps: 10, completed: true },
            { setNumber: 2, weight: 28, reps: 9, completed: true }
          ]
        }
      ]
    });

    assert(logSessionRes.status === 201 && logSessionRes.data.success, 'POST /api/workout-sessions successfully logs active session');
    assert(logSessionRes.data.newPRs && logSessionRes.data.newPRs.length > 0, 'Personal Record calculated for logged lifts');

    // ----------------------------------------------------
    // TEST 5: Nutrition Auto-Fill, Scaling & Meal Logging
    // ----------------------------------------------------
    console.log('\n--- 5. Testing Nutrition Auto-Fill, Scaling & Persistence ---');
    // Scenario: User selects Chicken Breast (1 serving = 240 kcal, 32g P, 0g C, 11g F), sets quantity to 2
    const servingQty = 2;
    const scaledCalories = chickenBreast.calories * servingQty; // 480
    const scaledProtein = chickenBreast.protein * servingQty;   // 64
    const scaledCarbs = chickenBreast.carbs * servingQty;       // 0
    const scaledFat = chickenBreast.fat * servingQty;           // 22

    const logMealRes = await apiCall('/nutrition/meals', 'POST', {
      userId: testUser._id.toString(),
      mealName: 'Lunch',
      items: [
        {
          foodName: chickenBreast.name,
          portion: chickenBreast.serving,
          quantity: servingQty,
          calories: chickenBreast.calories,
          protein: chickenBreast.protein,
          carbs: chickenBreast.carbs,
          fat: chickenBreast.fat,
          category: chickenBreast.category
        }
      ]
    });

    assert(logMealRes.status === 201 && logMealRes.data.success, 'POST /api/nutrition/meals logged meal successfully');
    const savedMeal = logMealRes.data.meal;
    assert(savedMeal.totalCalories === 480, `Meal total calories correctly scaled (Expected: 480, Got: ${savedMeal.totalCalories})`);
    assert(savedMeal.totalProtein === 64, `Meal total protein correctly scaled (Expected: 64, Got: ${savedMeal.totalProtein})`);

    // Verify daily totals summation
    const getMealsRes = await apiCall(`/nutrition/meals?userId=${testUser._id}`);
    assert(getMealsRes.status === 200 && getMealsRes.data.meals.length === 1, 'GET /api/nutrition/meals returns user logged meals');
    assert(getMealsRes.data.totals.calories === 480 && getMealsRes.data.totals.protein === 64, 'Daily nutrition totals accurately reflect scaled macros');

    // Clean up test records
    await WorkoutSession.deleteMany({ userId: testUser._id });
    await WorkoutProgram.deleteMany({ userId: testUser._id });
    await Nutrition.deleteMany({ userId: testUser._id });
    await Routine.deleteMany({ userId: testUser._id });
    await User.deleteOne({ _id: testUser._id });

    console.log('\n================================================================');
    console.log(`Verification Complete: ${passed} passed, ${failed} failed.`);
    console.log('================================================================\n');

  } catch (error) {
    console.error('Test execution error:', error);
    failed++;
  } finally {
    if (server) server.close();
    process.exit(failed > 0 ? 1 : 0);
  }
}

runPostProd9Verification();
