/**
 * Arc AI Fitness Coach — Demo Data Seed Script
 * 
 * Populates realistic demonstration data for immediate live walkthrough:
 * - User: Alex Rivera (28 yrs, 78 kg, 180 cm, Muscle Gain, 4 days/week, Intermediate)
 * - Workout Program: 4-Day Upper/Lower Hypertrophy Split
 * - Completed Workout Sessions with logged sets (bench press, squats, rows, etc.)
 * - Body Weight History entries showing realistic progression
 * 
 * Usage:
 *   npm run seed
 *   or
 *   node scripts/seed-demo.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const WorkoutProgram = require('../models/WorkoutProgram');
const WorkoutSession = require('../models/WorkoutSession');
const WeightEntry = require('../models/WeightEntry');

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://localhost:27017/arc';

async function seedDemoData() {
  console.log('⚡ Connecting to MongoDB for demo seeding...');
  await mongoose.connect(MONGO_URI);
  console.log('✅ Connected to MongoDB:', MONGO_URI);

  try {
    // 1. Clean previous demo seed if exists
    const demoEmail = 'alex.rivera@example.com';
    const existingUser = await User.findOne({ email: demoEmail });
    if (existingUser) {
      console.log('🧹 Cleaning up previous demo user records...');
      await WorkoutSession.deleteMany({ userId: existingUser._id });
      await WorkoutProgram.deleteMany({ userId: existingUser._id });
      await WeightEntry.deleteMany({ userId: existingUser._id });
      await User.deleteOne({ _id: existingUser._id });
    }

    // 2. Create Demo User Profile
    console.log('👤 Creating demo profile for Alex Rivera...');
    const demoUser = await User.create({
      name: 'Alex Rivera',
      email: demoEmail,
      age: 28,
      gender: 'Male',
      height: 180,
      weight: 78.5,
      goal: 'Muscle Gain',
      experience: 'Intermediate',
      daysPerWeek: 4,
      equipment: ['Full Gym', 'Barbell', 'Dumbbells', 'Cables', 'Machines'],
      diet: 'High Protein',
      notes: 'Focusing on progressive overload on compound lifts while maintaining shoulder health.'
    });
    console.log(`✅ Created User: ${demoUser.name} (_id: ${demoUser._id})`);

    // 3. Create Demo 4-Day Workout Program
    console.log('📋 Creating 4-Day Upper/Lower Hypertrophy Program...');
    const demoProgram = await WorkoutProgram.create({
      userId: demoUser._id,
      name: '4-Day Upper / Lower Hypertrophy Split',
      goal: 'Muscle Gain',
      daysPerWeek: 4,
      experience: 'Intermediate',
      equipment: ['Full Gym', 'Barbell', 'Dumbbells', 'Cables', 'Machines'],
      source: 'AI-Generated',
      days: [
        {
          dayNumber: 1,
          name: 'Day 1 — Upper Power & Chest/Back Focus',
          exercises: [
            {
              name: 'Barbell Bench Press',
              sets: 4,
              targetReps: '6-8',
              restSeconds: 150,
              notes: 'Drive through feet, slight arch, retract scapulae.'
            },
            {
              name: 'Chest-Supported Dumbbell Row',
              sets: 4,
              targetReps: '8-10',
              restSeconds: 120,
              notes: 'Full stretch at bottom, squeeze lats at top.'
            },
            {
              name: 'Overhead Standing Barbell Press',
              sets: 3,
              targetReps: '8-10',
              restSeconds: 120,
              notes: 'Brace core, press in straight vertical bar path.'
            },
            {
              name: 'Incline Dumbbell Curl',
              sets: 3,
              targetReps: '10-12',
              restSeconds: 90,
              notes: 'Keep elbows pinned back for long head emphasis.'
            },
            {
              name: 'Cable Overhead Triceps Extension',
              sets: 3,
              targetReps: '12-15',
              restSeconds: 90,
              notes: 'Maximize stretch on long triceps head.'
            }
          ]
        },
        {
          dayNumber: 2,
          name: 'Day 2 — Lower Quad & Hamstring Power',
          exercises: [
            {
              name: 'Barbell Back Squat',
              sets: 4,
              targetReps: '6-8',
              restSeconds: 180,
              notes: 'Hit parallel or deeper, maintain neutral lumbar spine.'
            },
            {
              name: 'Romanian Deadlift (RDL)',
              sets: 4,
              targetReps: '8-10',
              restSeconds: 150,
              notes: 'Hinge back at hips until deep hamstring stretch.'
            },
            {
              name: 'Leg Press (Quad Focus)',
              sets: 3,
              targetReps: '10-12',
              restSeconds: 90,
              notes: 'Low and close foot placement on platform.'
            },
            {
              name: 'Standing Calf Raise',
              sets: 4,
              targetReps: '12-15',
              restSeconds: 60,
              notes: '2 second pause at full stretch at bottom.'
            }
          ]
        },
        {
          dayNumber: 3,
          name: 'Day 3 — Upper Hypertrophy & Arms',
          exercises: [
            {
              name: 'Incline Dumbbell Bench Press',
              sets: 4,
              targetReps: '8-10',
              restSeconds: 120,
              notes: 'Set bench to 30 degrees for clavicular head stimulation.'
            },
            {
              name: 'Lat Pulldown (Neutral Grip)',
              sets: 4,
              targetReps: '10-12',
              restSeconds: 90,
              notes: 'Drive elbows downward to hips, lean slightly back.'
            },
            {
              name: 'Dumbbell Lateral Raise',
              sets: 4,
              targetReps: '12-15',
              restSeconds: 60,
              notes: 'Lead with elbows, slight forward torso tilt.'
            },
            {
              name: 'EZ-Bar Skull Crushers',
              sets: 3,
              targetReps: '10-12',
              restSeconds: 90,
              notes: 'Lower bar towards hairline for deep stretch.'
            }
          ]
        },
        {
          dayNumber: 4,
          name: 'Day 4 — Lower Posterior Chain & Accessories',
          exercises: [
            {
              name: 'Conventional Barbell Deadlift',
              sets: 3,
              targetReps: '5-6',
              restSeconds: 180,
              notes: 'Pack lats, pull slack out of bar before lifting.'
            },
            {
              name: 'Bulgarian Split Squat',
              sets: 3,
              targetReps: '8-10 / leg',
              restSeconds: 90,
              notes: 'Slight forward lean to emphasize glutes and quads.'
            },
            {
              name: 'Lying Leg Curl',
              sets: 3,
              targetReps: '10-12',
              restSeconds: 75,
              notes: 'Controlled 3-second eccentric on every repetition.'
            },
            {
              name: 'Hanging Knee / Leg Raise',
              sets: 3,
              targetReps: '12-15',
              restSeconds: 60,
              notes: 'Posterior pelvic tilt at the top for rectus abdominis.'
            }
          ]
        }
      ]
    });
    console.log(`✅ Created Program: ${demoProgram.name}`);

    // 4. Create Completed Workout Session Logs
    console.log('🏋️ Logging realistic past workout sessions...');
    const today = new Date();
    const session1Date = new Date(today.getTime() - (4 * 24 * 60 * 60 * 1000));
    const session2Date = new Date(today.getTime() - (2 * 24 * 60 * 60 * 1000));

    await WorkoutSession.create({
      userId: demoUser._id,
      workoutProgramId: demoProgram._id,
      workoutDayName: 'Day 1 — Upper Power & Chest/Back Focus',
      date: session1Date,
      durationMinutes: 52,
      exercises: [
        {
          exerciseName: 'Barbell Bench Press',
          sets: [
            { setNumber: 1, weight: 80, reps: 8, completed: true },
            { setNumber: 2, weight: 82.5, reps: 8, completed: true },
            { setNumber: 3, weight: 85, reps: 7, completed: true },
            { setNumber: 4, weight: 85, reps: 6, completed: true }
          ],
          notes: 'Felt strong, paused cleanly on last rep of set 1 and 2.'
        },
        {
          exerciseName: 'Chest-Supported Dumbbell Row',
          sets: [
            { setNumber: 1, weight: 30, reps: 10, completed: true },
            { setNumber: 2, weight: 32, reps: 9, completed: true },
            { setNumber: 3, weight: 32, reps: 8, completed: true }
          ]
        },
        {
          exerciseName: 'Overhead Standing Barbell Press',
          sets: [
            { setNumber: 1, weight: 50, reps: 8, completed: true },
            { setNumber: 2, weight: 52.5, reps: 8, completed: true },
            { setNumber: 3, weight: 52.5, reps: 7, completed: true }
          ]
        }
      ]
    });

    await WorkoutSession.create({
      userId: demoUser._id,
      workoutProgramId: demoProgram._id,
      workoutDayName: 'Day 2 — Lower Quad & Hamstring Power',
      date: session2Date,
      durationMinutes: 58,
      exercises: [
        {
          exerciseName: 'Barbell Back Squat',
          sets: [
            { setNumber: 1, weight: 105, reps: 8, completed: true },
            { setNumber: 2, weight: 110, reps: 7, completed: true },
            { setNumber: 3, weight: 110, reps: 6, completed: true },
            { setNumber: 4, weight: 112.5, reps: 5, completed: true }
          ],
          notes: 'Solid depth, maintained bracing through sticking point.'
        },
        {
          exerciseName: 'Romanian Deadlift (RDL)',
          sets: [
            { setNumber: 1, weight: 95, reps: 10, completed: true },
            { setNumber: 2, weight: 100, reps: 9, completed: true },
            { setNumber: 3, weight: 100, reps: 8, completed: true }
          ]
        },
        {
          exerciseName: 'Leg Press (Quad Focus)',
          sets: [
            { setNumber: 1, weight: 180, reps: 12, completed: true },
            { setNumber: 2, weight: 200, reps: 10, completed: true }
          ]
        }
      ]
    });
    console.log('✅ Created 2 realistic completed workout sessions.');

    // 5. Create Weight Tracking History Entries
    console.log('⚖️ Adding historical body weight entries...');
    await WeightEntry.create([
      {
        userId: demoUser._id,
        weight: 77.2,
        date: new Date(today.getTime() - (21 * 24 * 60 * 60 * 1000)),
        notes: 'Baseline weight at start of hypertrophy mesocycle'
      },
      {
        userId: demoUser._id,
        weight: 77.6,
        date: new Date(today.getTime() - (14 * 24 * 60 * 60 * 1000)),
        notes: 'Fasted morning check-in'
      },
      {
        userId: demoUser._id,
        weight: 78.1,
        date: new Date(today.getTime() - (7 * 24 * 60 * 60 * 1000)),
        notes: 'Caloric surplus on track (~300 kcal surplus)'
      },
      {
        userId: demoUser._id,
        weight: 78.5,
        date: today,
        notes: 'Current weight (+0.4 kg vs last week)'
      }
    ]);
    console.log('✅ Created 4 weight entries.');

    console.log('\n======================================================');
    console.log('🎉 DEMO SEED COMPLETED SUCCESSFULLY!');
    console.log('======================================================');
    console.log(`Demo User ID: ${demoUser._id}`);
    console.log(`Demo User Name: ${demoUser.name}`);
    console.log(`Demo User Email: ${demoUser.email}`);
    console.log('\nTo test in the browser:');
    console.log(`Open browser console on http://localhost:5173 and run:`);
    console.log(`localStorage.setItem('arc_user_id', '${demoUser._id}'); window.location.reload();`);
    console.log('======================================================\n');
  } catch (err) {
    console.error('❌ Demo seed failed:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

seedDemoData();
