const llmProvider = require('./providers/llmProvider');
const User = require('../models/User');
const WorkoutProgram = require('../models/WorkoutProgram');
const Routine = require('../models/Routine');
const retrievalService = require('./retrievalService');
const { filterWorkoutCandidate } = require('./safetyConstraintEngine');

/**
 * Workout Generation Service
 * 
 * Generates personalized, science-grounded workout programs with:
 * 1. Realistic gym session ordering (Primary Compound -> Secondary Compound -> Secondary Movement -> Isolation -> Accessory/Core).
 * 2. 3 Distinct Candidate Options (Balanced, Strength-Biased, Hypertrophy-Biased).
 * 3. Genuine variation on regeneration.
 * 4. Grounding in the exercise catalog & safety constraint engine.
 */

// Movement pool libraries mapping movement slots to real catalog exercises
const EXERCISE_POOLS = {
  pushPrimaryBarbell: ['Barbell Bench Press', 'Incline Barbell Bench Press', 'Overhead Standing Barbell Press (OHP)'],
  pushPrimaryDumbbell: ['Dumbbell Bench Press', 'Incline Dumbbell Press', 'Seated Dumbbell Shoulder Press'],
  pushSecondary: ['Incline Dumbbell Press', 'Dumbbell Bench Press', 'Dips', 'Push Ups', 'Incline Barbell Bench Press'],
  pushShoulder: ['Dumbbell Lateral Raise', 'Overhead Standing Barbell Press (OHP)', 'Seated Dumbbell Shoulder Press', 'Cable Lateral Raise'],
  pushTriceps: ['Cable Triceps Pushdown', 'Skull Crusher', 'Rope Pushdown'],
  pushAccessory: ['Cable Lateral Raise', 'Cable Chest Fly', 'Dumbbell Lateral Raise', 'Hanging Leg Raise'],

  pullPrimaryBarbell: ['Conventional Barbell Deadlift', 'Barbell Row'],
  pullPrimaryDumbbell: ['Chest-Supported Dumbbell Row', 'Dumbbell Row', 'Romanian Deadlift'],
  pullVertical: ['Lat Pulldown', 'Pull Ups', 'Chin Ups', 'Neutral Grip Lat Pulldown'],
  pullHorizontal: ['Chest-Supported Dumbbell Row', 'Seated Cable Row', 'Barbell Row', 'Dumbbell Row'],
  pullRearDelt: ['Face Pull', 'Rear Delt Fly', 'Reverse Pec Deck'],
  pullBiceps: ['Incline Dumbbell Curl', 'Barbell Curl', 'Hammer Curl', 'Preacher Curl'],
  pullAccessory: ['Face Pull', 'Hammer Curl', 'Hanging Leg Raise'],

  legPrimaryBarbell: ['Barbell Back Squat', 'Front Squat'],
  legPrimaryDumbbell: ['Goblet Squat', 'Bulgarian Split Squat', 'Romanian Deadlift'],
  legPrimaryMachine: ['Leg Press', 'Hack Squat'],
  legHinge: ['Romanian Deadlift', 'Conventional Barbell Deadlift'],
  legUnilateral: ['Bulgarian Split Squat', 'Walking Lunge', 'Leg Extension'],
  legHamstringIsolation: ['Lying Leg Curl', 'Seated Leg Curl', 'Romanian Deadlift'],
  legCalvesCore: ['Standing Calf Raise', 'Seated Calf Raise', 'Hanging Leg Raise', 'Plank'],

  fullBodyUpperPush: ['Barbell Bench Press', 'Incline Dumbbell Press', 'Dumbbell Bench Press'],
  fullBodyUpperPull: ['Chest-Supported Dumbbell Row', 'Lat Pulldown', 'Barbell Row'],
  fullBodyLower: ['Barbell Back Squat', 'Romanian Deadlift', 'Leg Press', 'Goblet Squat'],
  fullBodyShouldersArms: ['Dumbbell Lateral Raise', 'Cable Triceps Pushdown', 'Incline Dumbbell Curl', 'Face Pull'],
  fullBodyCore: ['Hanging Leg Raise', 'Plank', 'Cable Woodchopper']
};

function pickExercise(pool, variationIndex = 0) {
  if (!pool || pool.length === 0) return 'Push-ups';
  return pool[Math.abs(variationIndex) % pool.length];
}

/**
 * Generate a single coherent workout session with physiological ordering
 */
function buildSession({ type, dayNumber, bias = 'balanced', variation = 0, equipment = [] }) {
  const isDumbbellOnly = equipment.some(e => /dumbbell/i.test(e)) && !equipment.some(e => /barbell/i.test(e));
  const isBodyweightOnly = equipment.some(e => /bodyweight/i.test(e)) && equipment.length === 1;

  const exercises = [];
  let dayName = `Day ${dayNumber}`;
  let targetMuscleGroups = [];

  const setsPrimary = bias === 'strength' ? 4 : bias === 'hypertrophy' ? 4 : 3;
  const setsSecondary = bias === 'strength' ? 4 : 3;
  const setsIsolation = bias === 'hypertrophy' ? 4 : 3;

  const repsPrimary = bias === 'strength' ? '4-6' : bias === 'hypertrophy' ? '8-12' : '6-8';
  const repsSecondary = bias === 'strength' ? '6-8' : bias === 'hypertrophy' ? '10-12' : '8-10';
  const repsIsolation = bias === 'strength' ? '8-10' : bias === 'hypertrophy' ? '12-15' : '10-12';
  const repsAccessory = bias === 'strength' ? '10-12' : bias === 'hypertrophy' ? '15-20' : '12-15';

  const restPrimary = bias === 'strength' ? 180 : bias === 'hypertrophy' ? 90 : 120;
  const restSecondary = bias === 'strength' ? 120 : bias === 'hypertrophy' ? 75 : 90;
  const restIsolation = bias === 'strength' ? 90 : 60;

  if (type === 'Push') {
    dayName = `Day ${dayNumber} — Push (Chest, Shoulders, Triceps)`;
    targetMuscleGroups = ['Chest', 'Shoulders', 'Arms'];

    const primaryEx = isDumbbellOnly 
      ? pickExercise(EXERCISE_POOLS.pushPrimaryDumbbell, variation)
      : isBodyweightOnly ? 'Push-ups' : pickExercise(EXERCISE_POOLS.pushPrimaryBarbell, variation);
    
    const secondaryEx = pickExercise(EXERCISE_POOLS.pushSecondary, variation + 1);
    const shoulderEx = pickExercise(EXERCISE_POOLS.pushShoulder, variation);
    const tricepEx = pickExercise(EXERCISE_POOLS.pushTriceps, variation);
    const accessoryEx = pickExercise(EXERCISE_POOLS.pushAccessory, variation + 2);

    exercises.push(
      { name: primaryEx, sets: setsPrimary, targetReps: repsPrimary, restSeconds: restPrimary, notes: 'Primary compound push — full range of motion with active scapular control.' },
      { name: secondaryEx, sets: setsSecondary, targetReps: repsSecondary, restSeconds: restSecondary, notes: 'Secondary chest angle — controlled 2-3s eccentric descent.' },
      { name: shoulderEx, sets: setsSecondary, targetReps: repsIsolation, restSeconds: restIsolation, notes: 'Shoulder development — maintain tension throughout movement.' },
      { name: tricepEx, sets: setsIsolation, targetReps: repsIsolation, restSeconds: restIsolation, notes: 'Triceps lockout — full elbow extension without shoulder momentum.' },
      { name: accessoryEx, sets: 3, targetReps: repsAccessory, restSeconds: 60, notes: 'Accessory pump / stabilization — focus on high contraction quality.' }
    );
  } else if (type === 'Pull') {
    dayName = `Day ${dayNumber} — Pull (Back, Rear Delts, Biceps)`;
    targetMuscleGroups = ['Back', 'Shoulders', 'Arms'];

    const primaryEx = isDumbbellOnly
      ? pickExercise(EXERCISE_POOLS.pullPrimaryDumbbell, variation)
      : isBodyweightOnly ? 'Pull-ups' : pickExercise(EXERCISE_POOLS.pullPrimaryBarbell, variation);
    
    const vertPullEx = pickExercise(EXERCISE_POOLS.pullVertical, variation);
    const horizRowEx = pickExercise(EXERCISE_POOLS.pullHorizontal, variation + 1);
    const rearDeltEx = pickExercise(EXERCISE_POOLS.pullRearDelt, variation);
    const bicepEx = pickExercise(EXERCISE_POOLS.pullBiceps, variation);

    exercises.push(
      { name: primaryEx, sets: setsPrimary, targetReps: repsPrimary, restSeconds: restPrimary, notes: 'Primary compound pull — brace core and drive through the floor/hips.' },
      { name: vertPullEx, sets: setsSecondary, targetReps: repsSecondary, restSeconds: restSecondary, notes: 'Vertical pulling width — full stretch at top, pull to upper chest.' },
      { name: horizRowEx, sets: setsSecondary, targetReps: repsSecondary, restSeconds: restSecondary, notes: 'Horizontal thickness — pull elbows back and squeeze scapulae.' },
      { name: rearDeltEx, sets: setsIsolation, targetReps: repsAccessory, restSeconds: restIsolation, notes: 'Rear deltoid and rotator cuff posture support.' },
      { name: bicepEx, sets: setsIsolation, targetReps: repsIsolation, restSeconds: restIsolation, notes: 'Biceps flexion — minimize shoulder sway and squeeze at peak.' }
    );
  } else if (type === 'Legs') {
    dayName = `Day ${dayNumber} — Legs & Posterior Chain`;
    targetMuscleGroups = ['Legs', 'Core'];

    const primaryEx = isDumbbellOnly
      ? pickExercise(EXERCISE_POOLS.legPrimaryDumbbell, variation)
      : isBodyweightOnly ? 'Bodyweight Squats' : pickExercise(EXERCISE_POOLS.legPrimaryBarbell, variation);

    const hingeEx = pickExercise(EXERCISE_POOLS.legHinge, variation + 1);
    const unilateralEx = pickExercise(EXERCISE_POOLS.legUnilateral, variation);
    const hamEx = pickExercise(EXERCISE_POOLS.legHamstringIsolation, variation);
    const calvesCoreEx = pickExercise(EXERCISE_POOLS.legCalvesCore, variation);

    exercises.push(
      { name: primaryEx, sets: setsPrimary, targetReps: repsPrimary, restSeconds: restPrimary, notes: 'Primary lower body compound — hit parallel depth with stable foot tripod.' },
      { name: hingeEx, sets: setsSecondary, targetReps: repsSecondary, restSeconds: restSecondary, notes: 'Posterior chain hinge — push hips back, feel hamstring loading.' },
      { name: unilateralEx, sets: setsSecondary, targetReps: repsSecondary, restSeconds: restSecondary, notes: 'Unilateral leg strength — keep front knee tracking over toes.' },
      { name: hamEx, sets: setsIsolation, targetReps: repsIsolation, restSeconds: restIsolation, notes: 'Hamstring isolation — slow controlled lowering phase.' },
      { name: calvesCoreEx, sets: 4, targetReps: repsAccessory, restSeconds: 60, notes: 'Calf & core stability — hold contraction at top.' }
    );
  } else if (type === 'Upper') {
    dayName = `Day ${dayNumber} — Upper Body`;
    targetMuscleGroups = ['Chest', 'Back', 'Shoulders', 'Arms'];

    const pressEx = pickExercise(EXERCISE_POOLS.fullBodyUpperPush, variation);
    const rowEx = pickExercise(EXERCISE_POOLS.fullBodyUpperPull, variation);
    const shoulderEx = pickExercise(EXERCISE_POOLS.pushShoulder, variation + 1);
    const vertPullEx = pickExercise(EXERCISE_POOLS.pullVertical, variation + 1);
    const armEx = bias === 'hypertrophy' ? pickExercise(EXERCISE_POOLS.pushTriceps, variation) : pickExercise(EXERCISE_POOLS.pullBiceps, variation);

    exercises.push(
      { name: pressEx, sets: setsPrimary, targetReps: repsPrimary, restSeconds: restPrimary, notes: 'Upper body pressing compound — stable arch and controlled descent.' },
      { name: rowEx, sets: setsSecondary, targetReps: repsSecondary, restSeconds: restSecondary, notes: 'Upper body pulling compound — full scapular retraction.' },
      { name: shoulderEx, sets: setsSecondary, targetReps: repsIsolation, restSeconds: restSecondary, notes: 'Overhead shoulder development.' },
      { name: vertPullEx, sets: setsSecondary, targetReps: repsSecondary, restSeconds: restSecondary, notes: 'Lat pulldown or chin-up volume.' },
      { name: armEx, sets: setsIsolation, targetReps: repsIsolation, restSeconds: restIsolation, notes: 'Direct arm stimulation.' }
    );
  } else if (type === 'Lower') {
    dayName = `Day ${dayNumber} — Lower Body`;
    targetMuscleGroups = ['Legs', 'Core'];

    const squatEx = isDumbbellOnly ? pickExercise(EXERCISE_POOLS.legPrimaryDumbbell, variation) : pickExercise(EXERCISE_POOLS.legPrimaryBarbell, variation);
    const hingeEx = pickExercise(EXERCISE_POOLS.legHinge, variation);
    const quadEx = pickExercise(EXERCISE_POOLS.legUnilateral, variation + 1);
    const hamEx = pickExercise(EXERCISE_POOLS.legHamstringIsolation, variation + 1);
    const coreEx = pickExercise(EXERCISE_POOLS.legCalvesCore, variation + 1);

    exercises.push(
      { name: squatEx, sets: setsPrimary, targetReps: repsPrimary, restSeconds: restPrimary, notes: 'Squat pattern — brace core, full range of motion.' },
      { name: hingeEx, sets: setsSecondary, targetReps: repsSecondary, restSeconds: restSecondary, notes: 'Hinge pattern — active hamstring and glute recruitment.' },
      { name: quadEx, sets: setsSecondary, targetReps: repsSecondary, restSeconds: restSecondary, notes: 'Quad hypertrophy focus.' },
      { name: hamEx, sets: setsIsolation, targetReps: repsIsolation, restSeconds: restIsolation, notes: 'Hamstring isolation.' },
      { name: coreEx, sets: 4, targetReps: repsAccessory, restSeconds: 60, notes: 'Core stabilization.' }
    );
  } else {
    // Full Body
    dayName = `Day ${dayNumber} — Full Body`;
    targetMuscleGroups = ['Chest', 'Back', 'Legs', 'Core'];

    const legEx = pickExercise(EXERCISE_POOLS.fullBodyLower, variation + dayNumber);
    const pushEx = pickExercise(EXERCISE_POOLS.fullBodyUpperPush, variation + dayNumber);
    const pullEx = pickExercise(EXERCISE_POOLS.fullBodyUpperPull, variation + dayNumber);
    const shoulderEx = pickExercise(EXERCISE_POOLS.fullBodyShouldersArms, variation + dayNumber);
    const coreEx = pickExercise(EXERCISE_POOLS.fullBodyCore, variation + dayNumber);

    exercises.push(
      { name: legEx, sets: setsPrimary, targetReps: repsPrimary, restSeconds: restPrimary, notes: 'Primary compound foundation.' },
      { name: pushEx, sets: setsSecondary, targetReps: repsSecondary, restSeconds: restSecondary, notes: 'Upper body pressing volume.' },
      { name: pullEx, sets: setsSecondary, targetReps: repsSecondary, restSeconds: restSecondary, notes: 'Upper body pulling volume.' },
      { name: shoulderEx, sets: setsIsolation, targetReps: repsIsolation, restSeconds: restIsolation, notes: 'Deltoid and arm isolation.' },
      { name: coreEx, sets: 3, targetReps: repsAccessory, restSeconds: 60, notes: 'Core bracing and trunk stabilization.' }
    );
  }

  return {
    dayNumber,
    name: dayName,
    targetMuscleGroups,
    exercises
  };
}

/**
 * Build a complete candidate program tailored to user parameters and bias
 */
function buildCandidateProgram({ user, bias = 'balanced', variation = 0 }) {
  const daysPerWeek = user.daysPerWeek || 3;
  const goal = user.goal || 'General Fitness';
  const experience = user.experience || 'Beginner';
  const equipment = Array.isArray(user.equipment) ? user.equipment : ['Full Gym'];

  let programName = '';
  let biasDescription = '';
  let days = [];

  if (bias === 'strength') {
    biasDescription = 'Strength-Biased (Heavy compound intensity, lower rep ranges, longer rest periods)';
  } else if (bias === 'hypertrophy') {
    biasDescription = 'Hypertrophy-Biased (Higher training volume, targeted isolation movements, metabolic pump)';
  } else {
    biasDescription = 'Balanced (Optimal blend of progressive compound overload and hypertrophy accessories)';
  }

  if (daysPerWeek === 3) {
    if (experience === 'Beginner' && bias === 'balanced') {
      programName = `3-Day Full Body ${bias === 'strength' ? 'Strength' : 'Foundation'} Routine`;
      days = [
        buildSession({ type: 'Full Body', dayNumber: 1, bias, variation, equipment }),
        buildSession({ type: 'Full Body', dayNumber: 2, bias, variation: variation + 2, equipment }),
        buildSession({ type: 'Full Body', dayNumber: 3, bias, variation: variation + 4, equipment })
      ];
    } else {
      programName = `3-Day Push / Pull / Legs (${bias.charAt(0).toUpperCase() + bias.slice(1)})`;
      days = [
        buildSession({ type: 'Push', dayNumber: 1, bias, variation, equipment }),
        buildSession({ type: 'Pull', dayNumber: 2, bias, variation, equipment }),
        buildSession({ type: 'Legs', dayNumber: 3, bias, variation, equipment })
      ];
    }
  } else if (daysPerWeek === 4) {
    programName = `4-Day Upper / Lower (${bias.charAt(0).toUpperCase() + bias.slice(1)})`;
    days = [
      buildSession({ type: 'Upper', dayNumber: 1, bias, variation, equipment }),
      buildSession({ type: 'Lower', dayNumber: 2, bias, variation, equipment }),
      buildSession({ type: 'Upper', dayNumber: 3, bias, variation: variation + 3, equipment }),
      buildSession({ type: 'Lower', dayNumber: 4, bias, variation: variation + 3, equipment })
    ];
  } else if (daysPerWeek === 5) {
    programName = `5-Day Upper / Lower + PPL (${bias.charAt(0).toUpperCase() + bias.slice(1)})`;
    days = [
      buildSession({ type: 'Upper', dayNumber: 1, bias, variation, equipment }),
      buildSession({ type: 'Lower', dayNumber: 2, bias, variation, equipment }),
      buildSession({ type: 'Push', dayNumber: 3, bias, variation: variation + 1, equipment }),
      buildSession({ type: 'Pull', dayNumber: 4, bias, variation: variation + 1, equipment }),
      buildSession({ type: 'Legs', dayNumber: 5, bias, variation: variation + 1, equipment })
    ];
  } else if (daysPerWeek >= 6) {
    programName = `6-Day Push / Pull / Legs 2X (${bias.charAt(0).toUpperCase() + bias.slice(1)})`;
    days = [
      buildSession({ type: 'Push', dayNumber: 1, bias, variation, equipment }),
      buildSession({ type: 'Pull', dayNumber: 2, bias, variation, equipment }),
      buildSession({ type: 'Legs', dayNumber: 3, bias, variation, equipment }),
      buildSession({ type: 'Push', dayNumber: 4, bias, variation: variation + 2, equipment }),
      buildSession({ type: 'Pull', dayNumber: 5, bias, variation: variation + 2, equipment }),
      buildSession({ type: 'Legs', dayNumber: 6, bias, variation: variation + 2, equipment })
    ];
  } else {
    // 1-2 Days
    programName = `${daysPerWeek}-Day Total Body (${bias.charAt(0).toUpperCase() + bias.slice(1)})`;
    for (let i = 1; i <= daysPerWeek; i++) {
      days.push(buildSession({ type: 'Full Body', dayNumber: i, bias, variation: variation + (i * 2), equipment }));
    }
  }

  const rawProgram = {
    name: programName,
    goal,
    daysPerWeek,
    experience,
    equipment,
    bias,
    biasDescription,
    days
  };

  // Run through safety constraint engine
  if (user.healthConstraints) {
    const safetyResult = filterWorkoutCandidate(rawProgram, user.healthConstraints);
    return validateWorkoutProgramData(safetyResult.workout);
  }

  return validateWorkoutProgramData(rawProgram);
}

/**
 * Generate 3 distinct workout candidate options
 */
async function generateWorkoutCandidates(userId, { seed = 0 } = {}) {
  if (!userId) {
    throw new Error('User ID is required to generate workout candidates.');
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new Error('User profile not found in database.');
  }

  const varOffset = Math.abs(Math.floor(Number(seed) || 0));

  const option1 = buildCandidateProgram({ user, bias: 'balanced', variation: varOffset });
  const option2 = buildCandidateProgram({ user, bias: 'strength', variation: varOffset + 1 });
  const option3 = buildCandidateProgram({ user, bias: 'hypertrophy', variation: varOffset + 2 });

  return [
    {
      optionId: 'balanced',
      label: 'Option 1 — Balanced',
      badge: 'Recommended',
      description: 'Optimal balance of compound progressive overload and hypertrophy accessory volume.',
      program: option1
    },
    {
      optionId: 'strength',
      label: 'Option 2 — Strength-Biased',
      badge: 'Heavy & Low Reps',
      description: 'Heavier compound lifts, lower rep ranges, and longer rest for maximal force production.',
      program: option2
    },
    {
      optionId: 'hypertrophy',
      label: 'Option 3 — Hypertrophy-Biased',
      badge: 'High Volume',
      description: 'Higher volume, targeted muscle isolation, and metabolic pump with shorter rest intervals.',
      program: option3
    }
  ];
}

/**
 * Validates the raw JSON output from the AI to ensure complete integrity.
 */
function validateWorkoutProgramData(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid workout program: Root output must be a valid JSON object.');
  }

  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    throw new Error('Invalid workout program: "name" must be a non-empty string.');
  }

  if (!Array.isArray(data.days) || data.days.length === 0) {
    throw new Error('Invalid workout program: "days" must be a non-empty array of workout days.');
  }

  const validatedDays = [];

  for (let i = 0; i < data.days.length; i++) {
    const day = data.days[i];
    if (!day || typeof day !== 'object') {
      throw new Error(`Invalid workout program: Day ${i + 1} must be an object.`);
    }

    if (!day.name || typeof day.name !== 'string' || day.name.trim().length === 0) {
      throw new Error(`Invalid workout program: Day ${i + 1} is missing a valid name.`);
    }

    if (!Array.isArray(day.exercises) || day.exercises.length === 0) {
      throw new Error(`Invalid workout program: Day "${day.name}" must contain at least 1 exercise.`);
    }

    const validatedExercises = [];

    for (let j = 0; j < day.exercises.length; j++) {
      const ex = day.exercises[j];
      if (!ex || typeof ex !== 'object') {
        throw new Error(`Invalid exercise at Day ${i + 1}, index ${j + 1}.`);
      }

      const exName = (ex.name || ex.exerciseName || '').trim();
      if (!exName) {
        throw new Error(`Invalid exercise name at Day ${i + 1}, index ${j + 1}.`);
      }

      const sets = Number(ex.sets);
      if (isNaN(sets) || sets < 1 || sets > 20) {
        throw new Error(`Invalid sets count for "${exName}" (must be between 1 and 20).`);
      }

      const targetReps = ex.targetReps ? String(ex.targetReps).trim() : '8-12';
      const restSeconds = Number(ex.restSeconds) >= 0 ? Number(ex.restSeconds) : 90;
      const notes = ex.notes ? String(ex.notes).trim() : '';

      validatedExercises.push({
        name: exName,
        sets: Math.round(sets),
        targetReps,
        restSeconds: Math.round(restSeconds),
        notes
      });
    }

    validatedDays.push({
      dayNumber: Number(day.dayNumber) || (i + 1),
      name: day.name.trim(),
      targetMuscleGroups: Array.isArray(day.targetMuscleGroups) ? day.targetMuscleGroups : [],
      exercises: validatedExercises
    });
  }

  return {
    name: data.name.trim(),
    goal: data.goal ? String(data.goal).trim() : 'General Fitness',
    daysPerWeek: validatedDays.length,
    bias: data.bias || 'balanced',
    biasDescription: data.biasDescription || '',
    days: validatedDays
  };
}

/**
 * Generates and saves an evidence-grounded, structured workout program for a user.
 */
async function generateWorkoutProgram(userId, { optionIndex = 0, seed = Date.now() } = {}) {
  if (!userId) {
    throw new Error('User ID is required to generate a workout program.');
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new Error('User profile not found in database.');
  }

  const candidates = await generateWorkoutCandidates(userId, { seed });
  const selectedCandidate = candidates[optionIndex] || candidates[0];
  const programData = selectedCandidate.program;

  // Deactivate previous active programs
  await WorkoutProgram.updateMany({ userId: user._id, isActive: true }, { isActive: false });

  // Save new WorkoutProgram document in MongoDB
  const newProgram = await WorkoutProgram.create({
    userId: user._id,
    name: programData.name,
    goal: programData.goal || user.goal,
    daysPerWeek: programData.daysPerWeek || (programData.days ? programData.days.length : 3),
    experience: user.experience || 'Beginner',
    equipment: user.equipment || [],
    days: programData.days,
    isActive: true
  });

  return newProgram;
}

module.exports = {
  generateWorkoutProgram,
  generateWorkoutCandidates,
  validateWorkoutProgramData
};

