const llmProvider = require('./providers/llmProvider');
const User = require('../models/User');
const WorkoutProgram = require('../models/WorkoutProgram');
const Routine = require('../models/Routine');
const retrievalService = require('./retrievalService');
const { filterWorkoutCandidate, buildSafetyPromptInstructions } = require('./safetyConstraintEngine');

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

function detectSessionType(dayName = '', targetMuscleGroups = []) {
  const combined = `${dayName} ${targetMuscleGroups.join(' ')}`.toLowerCase();
  if (/push/i.test(combined) || (/chest/i.test(combined) && /tricep/i.test(combined))) return 'Push';
  if (/pull/i.test(combined) || (/back/i.test(combined) && /bicep/i.test(combined))) return 'Pull';
  if (/leg|quad|hamstring|glute|calf/i.test(combined) && !/upper/i.test(combined)) return 'Legs';
  if (/upper/i.test(combined)) return 'Upper';
  if (/lower/i.test(combined)) return 'Lower';
  if (/chest/i.test(combined)) return 'Push';
  if (/back/i.test(combined)) return 'Pull';
  if (/shoulder|arm/i.test(combined)) return 'Upper';
  return 'Full Body';
}

/**
 * Resolves authoritative context for workout generation: ACTIVE ROUTINE > PROFILE
 * 
 * 1. If active routine exists:
 *    - Preserves split type, number of days, day structure, and routine name.
 *    - Falls back to profile only for missing fields (e.g. goal, equipment, healthConstraints).
 * 2. If NO active routine exists:
 *    - Uses user Profile settings as generation context.
 */
async function getWorkoutGenerationContext(userId) {
  if (!userId) {
    throw new Error('User ID is required to get workout generation context.');
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new Error('User profile not found in database.');
  }

  // 1. Look for active routine (check user.activeRoutineId first, then Routine.findOne)
  let activeRoutine = null;
  if (user.activeRoutineId) {
    activeRoutine = await Routine.findById(user.activeRoutineId);
    if (activeRoutine && activeRoutine.isActive === false) {
      activeRoutine = null;
    }
  }

  if (!activeRoutine) {
    activeRoutine = await Routine.findOne({ userId: user._id, isActive: true });
  }

  // 2. ACTIVE ROUTINE TAKES AUTHORITATIVE PRECEDENCE
  if (activeRoutine && Array.isArray(activeRoutine.days) && activeRoutine.days.length > 0) {
    const cleanDays = activeRoutine.days.map((d, idx) => ({
      dayNumber: d.dayNumber || (idx + 1),
      name: d.name || `Day ${idx + 1}`,
      targetMuscleGroups: Array.isArray(d.targetMuscleGroups) ? d.targetMuscleGroups : [],
      exercises: Array.isArray(d.exercises) ? d.exercises : []
    }));

    return {
      source: 'ACTIVE_ROUTINE',
      activeRoutineId: activeRoutine._id,
      routineName: activeRoutine.name,
      splitType: activeRoutine.splitType || 'Custom Split',
      daysPerWeek: activeRoutine.daysPerWeek || cleanDays.length,
      days: cleanDays,
      goal: user.goal || 'General Fitness',
      experience: user.experience || 'Beginner',
      equipment: (Array.isArray(user.equipment) && user.equipment.length > 0) ? user.equipment : ['Full Gym'],
      healthConstraints: user.healthConstraints || null,
      user
    };
  }

  // 3. FALLBACK TO PROFILE PREFERENCES
  const daysPerWeek = user.daysPerWeek || 3;
  let splitType = 'Full Body';
  if (daysPerWeek === 3) splitType = 'Push / Pull / Legs';
  else if (daysPerWeek === 4) splitType = 'Upper / Lower';
  else if (daysPerWeek === 5) splitType = 'Upper / Lower + PPL';
  else if (daysPerWeek >= 6) splitType = 'Push / Pull / Legs 2X';

  return {
    source: 'PROFILE',
    activeRoutineId: null,
    routineName: `${daysPerWeek}-Day ${splitType}`,
    splitType,
    daysPerWeek,
    days: [],
    goal: user.goal || 'General Fitness',
    experience: user.experience || 'Beginner',
    equipment: (Array.isArray(user.equipment) && user.equipment.length > 0) ? user.equipment : ['Full Gym'],
    healthConstraints: user.healthConstraints || null,
    user
  };
}

/**
 * Build a complete candidate program tailored to resolved context and bias
 */
function buildCandidateProgramFromContext(context, bias = 'balanced', variation = 0) {
  const { source, routineName, splitType, daysPerWeek, days: routineDays, goal, experience, equipment, healthConstraints } = context;

  const biasTitle = bias === 'strength' ? 'Strength-Biased' : bias === 'hypertrophy' ? 'Hypertrophy-Biased' : 'Balanced';
  let biasDescription = '';

  if (bias === 'strength') {
    biasDescription = 'Strength-Biased (Heavy compound intensity, lower rep ranges, longer rest periods)';
  } else if (bias === 'hypertrophy') {
    biasDescription = 'Hypertrophy-Biased (Higher training volume, targeted isolation movements, metabolic pump)';
  } else {
    biasDescription = 'Balanced (Optimal blend of progressive compound overload and hypertrophy accessories)';
  }

  let programName = '';
  let generatedDays = [];

  if (source === 'ACTIVE_ROUTINE' && routineDays && routineDays.length > 0) {
    programName = `${routineName} — ${biasTitle}`;

    generatedDays = routineDays.map((d, dIdx) => {
      const detectedType = detectSessionType(d.name, d.targetMuscleGroups);
      const session = buildSession({
        type: detectedType,
        dayNumber: d.dayNumber || (dIdx + 1),
        bias,
        variation: variation + (dIdx * 2),
        equipment
      });

      // Preserve original day name if descriptive
      return {
        ...session,
        name: d.name || session.name,
        targetMuscleGroups: d.targetMuscleGroups && d.targetMuscleGroups.length > 0 ? d.targetMuscleGroups : session.targetMuscleGroups
      };
    });
  } else {
    // Generated from Profile
    if (daysPerWeek === 3) {
      if (experience === 'Beginner' && bias === 'balanced') {
        programName = `3-Day Full Body ${biasTitle} Routine`;
        generatedDays = [
          buildSession({ type: 'Full Body', dayNumber: 1, bias, variation, equipment }),
          buildSession({ type: 'Full Body', dayNumber: 2, bias, variation: variation + 2, equipment }),
          buildSession({ type: 'Full Body', dayNumber: 3, bias, variation: variation + 4, equipment })
        ];
      } else {
        programName = `3-Day Push / Pull / Legs (${biasTitle})`;
        generatedDays = [
          buildSession({ type: 'Push', dayNumber: 1, bias, variation, equipment }),
          buildSession({ type: 'Pull', dayNumber: 2, bias, variation, equipment }),
          buildSession({ type: 'Legs', dayNumber: 3, bias, variation, equipment })
        ];
      }
    } else if (daysPerWeek === 4) {
      programName = `4-Day Upper / Lower (${biasTitle})`;
      generatedDays = [
        buildSession({ type: 'Upper', dayNumber: 1, bias, variation, equipment }),
        buildSession({ type: 'Lower', dayNumber: 2, bias, variation, equipment }),
        buildSession({ type: 'Upper', dayNumber: 3, bias, variation: variation + 3, equipment }),
        buildSession({ type: 'Lower', dayNumber: 4, bias, variation: variation + 3, equipment })
      ];
    } else if (daysPerWeek === 5) {
      programName = `5-Day Upper / Lower + PPL (${biasTitle})`;
      generatedDays = [
        buildSession({ type: 'Upper', dayNumber: 1, bias, variation, equipment }),
        buildSession({ type: 'Lower', dayNumber: 2, bias, variation, equipment }),
        buildSession({ type: 'Push', dayNumber: 3, bias, variation: variation + 1, equipment }),
        buildSession({ type: 'Pull', dayNumber: 4, bias, variation: variation + 1, equipment }),
        buildSession({ type: 'Legs', dayNumber: 5, bias, variation: variation + 1, equipment })
      ];
    } else if (daysPerWeek >= 6) {
      programName = `6-Day Push / Pull / Legs 2X (${biasTitle})`;
      generatedDays = [
        buildSession({ type: 'Push', dayNumber: 1, bias, variation, equipment }),
        buildSession({ type: 'Pull', dayNumber: 2, bias, variation, equipment }),
        buildSession({ type: 'Legs', dayNumber: 3, bias, variation, equipment }),
        buildSession({ type: 'Push', dayNumber: 4, bias, variation: variation + 2, equipment }),
        buildSession({ type: 'Pull', dayNumber: 5, bias, variation: variation + 2, equipment }),
        buildSession({ type: 'Legs', dayNumber: 6, bias, variation: variation + 2, equipment })
      ];
    } else {
      // 1-2 Days
      programName = `${daysPerWeek}-Day Total Body (${biasTitle})`;
      for (let i = 1; i <= daysPerWeek; i++) {
        generatedDays.push(buildSession({ type: 'Full Body', dayNumber: i, bias, variation: variation + (i * 2), equipment }));
      }
    }
  }

  const rawProgram = {
    name: programName,
    goal,
    daysPerWeek: generatedDays.length,
    experience,
    equipment,
    bias,
    biasDescription,
    days: generatedDays
  };

  // Run through safety constraint engine
  if (healthConstraints) {
    const safetyResult = filterWorkoutCandidate(rawProgram, healthConstraints);
    return validateWorkoutProgramData(safetyResult.workout);
  }

  return validateWorkoutProgramData(rawProgram);
}

/**
 * Constructs detailed prompt for Gemini structured 3-candidate generation
 */
function buildGeminiWorkoutPrompt(context, seed = 0) {
  const { source, routineName, splitType, daysPerWeek, days: routineDays, goal, experience, equipment, healthConstraints, user } = context;

  const safetyInstructions = buildSafetyPromptInstructions(healthConstraints);

  let structureDescription = '';
  if (source === 'ACTIVE_ROUTINE' && routineDays && routineDays.length > 0) {
    const daySummaries = routineDays.map((d, i) => `  - Day ${d.dayNumber || (i + 1)}: "${d.name}" (Target muscle groups: ${d.targetMuscleGroups?.join(', ') || 'General'})`).join('\n');
    structureDescription = `CRITICAL ARCHITECTURE REQUIREMENT (ACTIVE ROUTINE PRECEDENCE):
The user has an ACTIVE SAVED ROUTINE named "${routineName}" with split "${splitType}" (${daysPerWeek} days/week).
You MUST generate all 3 candidate options using EXACTLY these ${daysPerWeek} days and day structure:
${daySummaries}
Do NOT change the split type or number of days.`;
  } else {
    structureDescription = `WORKOUT STRUCTURE:
The user has no active routine. Generate a tailored ${daysPerWeek}-day split ("${splitType}") based on their profile.`;
  }

  const equipmentList = (Array.isArray(equipment) && equipment.length > 0) ? equipment.join(', ') : 'Full Gym';
  const dietaryPref = user?.diet ? `Dietary Preference: ${user.diet}` : '';

  return `You are Arc's elite Exercise Science AI.
Generate 3 distinct, high-quality, evidence-grounded workout candidates for the user.

USER PROFILE & CONTEXT:
- Primary Goal: ${goal}
- Experience Level: ${experience}
- Training Frequency: ${daysPerWeek} days/week
- Available Equipment: ${equipmentList}
${dietaryPref}
${structureDescription}

${safetyInstructions ? `HEALTH & SAFETY CONSTRAINTS (STRICT COMPLIANCE REQUIRED):\n${safetyInstructions}` : ''}

GENERATION REQUIREMENTS:
1. Generate EXACTLY 3 candidate options:
   - Candidate 1: optionId="balanced", label="Option 1 — Balanced", badge="Recommended", description="Optimal balance of compound progressive overload and hypertrophy accessory volume"
   - Candidate 2: optionId="strength", label="Option 2 — Strength-Biased", badge="Heavy & Low Reps", description="Heavier compound lifts, lower rep ranges, and longer rest for maximal force production"
   - Candidate 3: optionId="hypertrophy", label="Option 3 — Hypertrophy-Biased", badge="High Volume", description="Higher volume, targeted muscle isolation, and metabolic pump with shorter rest intervals"
2. For EVERY workout day:
   - Include 4 to 6 realistic gym exercises in physiological order:
     1. Primary Compound Movement
     2. Secondary Compound Movement
     3. Secondary / Isolation Movement
     4. Isolation / Accessory / Core Movement
   - Specify for each exercise:
     * "name": clean real gym exercise name (e.g. "Barbell Bench Press", "Lat Pulldown", "Incline Dumbbell Press", "Leg Press", "Cable Lateral Raise")
     * "sets": integer (3 to 5)
     * "targetReps": string (e.g. "4-6", "6-8", "8-12", "12-15")
     * "restSeconds": integer (60 to 180)
     * "notes": concise coaching/form cue
3. If health constraints are specified (e.g. lower back, knee, shoulder, wrist, neck, elbow, ankle), STRICTLY avoid contraindicated movements and provide safe substitutes.
4. Output MUST be strict JSON with root key "candidates" containing exactly 3 candidate objects.

JSON schema:
{
  "candidates": [
    {
      "optionId": "balanced",
      "label": "Option 1 — Balanced",
      "badge": "Recommended",
      "description": "Optimal balance of compound progressive overload and hypertrophy accessory volume",
      "program": {
        "name": "Program Title",
        "goal": "${goal}",
        "daysPerWeek": ${daysPerWeek},
        "bias": "balanced",
        "biasDescription": "Balanced training focus",
        "days": [
          {
            "dayNumber": 1,
            "name": "Day 1 Name",
            "targetMuscleGroups": ["Chest", "Shoulders", "Arms"],
            "exercises": [
              {
                "name": "Exercise Name",
                "sets": 3,
                "targetReps": "8-12",
                "restSeconds": 90,
                "notes": "Coaching cue"
              }
            ]
          }
        ]
      }
    }
  ]
}
Seed variation: ${seed}`;
}

/**
 * Generate 3 distinct workout candidate options based on authoritative context (ACTIVE ROUTINE > PROFILE)
 */
async function generateWorkoutCandidates(userId, { seed = 0 } = {}) {
  if (!userId) {
    throw new Error('User ID is required to generate workout candidates.');
  }

  const context = await getWorkoutGenerationContext(userId);
  const varOffset = Math.abs(Math.floor(Number(seed) || 0));

  // If Gemini LLM is configured, attempt AI structured generation
  if (llmProvider.isConfigured()) {
    try {
      const prompt = buildGeminiWorkoutPrompt(context, varOffset);
      const systemPrompt = `You are Arc, an elite strength and conditioning AI. You output strict JSON containing 3 distinct workout candidate options conforming to exercise science principles, the user's active routine structure, and health constraints.`;

      const aiResponse = await llmProvider.generateStructuredJSON({
        systemPrompt,
        prompt,
        temperature: 0.4,
        maxTokens: 5000
      });

      if (aiResponse && Array.isArray(aiResponse.candidates) && aiResponse.candidates.length === 3) {
        const validatedCandidates = [];

        for (let i = 0; i < aiResponse.candidates.length; i++) {
          const cand = aiResponse.candidates[i];
          if (!cand || !cand.program) continue;

          let rawProgram = cand.program;
          // Apply safety constraint engine filtering
          if (context.healthConstraints) {
            const safetyResult = filterWorkoutCandidate(rawProgram, context.healthConstraints);
            rawProgram = safetyResult.workout;
          }

          const validatedProgram = validateWorkoutProgramData(rawProgram);
          const defaultBias = i === 0 ? 'balanced' : i === 1 ? 'strength' : 'hypertrophy';
          const defaultLabel = i === 0 ? 'Option 1 — Balanced' : i === 1 ? 'Option 2 — Strength-Biased' : 'Option 3 — Hypertrophy-Biased';
          const defaultBadge = i === 0 ? 'Recommended' : i === 1 ? 'Heavy & Low Reps' : 'High Volume';

          validatedCandidates.push({
            optionId: cand.optionId || defaultBias,
            label: cand.label || defaultLabel,
            badge: cand.badge || defaultBadge,
            description: cand.description || validatedProgram.biasDescription || `Tailored ${defaultBias} program`,
            program: validatedProgram
          });
        }

        if (validatedCandidates.length === 3) {
          return validatedCandidates;
        }
      }
    } catch (aiErr) {
      console.warn('Gemini structured workout generation fallback note:', aiErr.message || aiErr);
    }
  }

  // Deterministic evidence-grounded generation fallback
  const option1 = buildCandidateProgramFromContext(context, 'balanced', varOffset);
  const option2 = buildCandidateProgramFromContext(context, 'strength', varOffset + 1);
  const option3 = buildCandidateProgramFromContext(context, 'hypertrophy', varOffset + 2);

  const routineLabel = context.source === 'ACTIVE_ROUTINE' ? `for ${context.routineName}` : '';

  return [
    {
      optionId: 'balanced',
      label: 'Option 1 — Balanced',
      badge: 'Recommended',
      description: `Optimal balance of compound progressive overload and hypertrophy accessory volume ${routineLabel}.`.trim(),
      program: option1
    },
    {
      optionId: 'strength',
      label: 'Option 2 — Strength-Biased',
      badge: 'Heavy & Low Reps',
      description: `Heavier compound lifts, lower rep ranges, and longer rest for maximal force production ${routineLabel}.`.trim(),
      program: option2
    },
    {
      optionId: 'hypertrophy',
      label: 'Option 3 — Hypertrophy-Biased',
      badge: 'High Volume',
      description: `Higher volume, targeted muscle isolation, and metabolic pump with shorter rest intervals ${routineLabel}.`.trim(),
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

  const context = await getWorkoutGenerationContext(userId);
  const candidates = await generateWorkoutCandidates(userId, { seed });
  const selectedCandidate = candidates[optionIndex] || candidates[0];
  const programData = selectedCandidate.program;

  // Deactivate previous active programs
  await WorkoutProgram.updateMany({ userId: context.user._id, isActive: true }, { isActive: false });

  // Save new WorkoutProgram document in MongoDB
  const newProgram = await WorkoutProgram.create({
    userId: context.user._id,
    name: programData.name,
    goal: programData.goal || context.goal,
    daysPerWeek: programData.daysPerWeek || (programData.days ? programData.days.length : 3),
    experience: context.experience || 'Beginner',
    equipment: context.equipment || [],
    source: context.source === 'ACTIVE_ROUTINE' ? 'Template' : 'AI',
    routineId: context.activeRoutineId || null,
    days: programData.days,
    isActive: true
  });

  return newProgram;
}

module.exports = {
  getWorkoutGenerationContext,
  generateWorkoutProgram,
  generateWorkoutCandidates,
  validateWorkoutProgramData
};

