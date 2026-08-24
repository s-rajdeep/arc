const llmProvider = require('./providers/llmProvider');
const User = require('../models/User');
const WorkoutProgram = require('../models/WorkoutProgram');
const retrievalService = require('./retrievalService');

/**
 * Workout Generation Service
 * 
 * Generates personalized, science-grounded workout programs by combining
 * the user's profile, training goals, equipment, and RAG knowledge retrieval.
 * Enforces structured JSON output and thorough schema validation before saving to MongoDB.
 */

/**
 * Fallback deterministic generator for offline testing or when OpenAI API key is unavailable.
 * Generates a scientifically tailored workout split matching user stats and equipment.
 */
function generateDeterministicFallbackProgram(user) {
  const daysPerWeek = user.daysPerWeek || 3;
  const goal = user.goal || 'Muscle Gain';
  const experience = user.experience || 'Beginner';
  const equipment = (Array.isArray(user.equipment) && user.equipment.length > 0)
    ? user.equipment
    : ['Dumbbells', 'Barbell', 'Benches', 'Pull-up Bar'];

  const hasDumbbells = equipment.some(e => /dumbbell/i.test(e));
  const hasBarbell = equipment.some(e => /barbell/i.test(e));
  const hasCables = equipment.some(e => /cable/i.test(e));

  const pressMovement = hasBarbell ? 'Barbell Bench Press' : hasDumbbells ? 'Incline Dumbbell Press' : 'Push-ups';
  const rowMovement = hasBarbell ? 'Barbell Bent-Over Row' : hasDumbbells ? 'Dumbbell Row' : 'Inverted Row';
  const legMovement = hasBarbell ? 'Barbell Back Squat' : hasDumbbells ? 'Goblet Squat' : 'Bodyweight Squats';
  const hingeMovement = hasBarbell ? 'Romanian Deadlift' : hasDumbbells ? 'Dumbbell Romanian Deadlift' : 'Single-Leg Glute Bridge';
  const shoulderMovement = hasDumbbells ? 'Dumbbell Overhead Press' : 'Pike Push-ups';
  const isolationMovement = hasDumbbells ? 'Dumbbell Lateral Raise' : (hasCables ? 'Cable Lateral Raise' : 'Rear Delt Flyes');

  let programName = `${daysPerWeek}-Day ${goal} Program (${experience})`;
  let days = [];

  if (daysPerWeek <= 3) {
    // Full Body or 3-Day Push/Pull/Legs
    if (daysPerWeek === 3 && experience !== 'Beginner') {
      programName = `3-Day Push/Pull/Legs ${goal} Program`;
      days = [
        {
          dayNumber: 1,
          name: 'Day 1 — Push (Chest, Shoulders, Triceps)',
          exercises: [
            { name: pressMovement, sets: 3, targetReps: '8-12', restSeconds: 120, notes: 'Focus on full range of motion and 2-second eccentric control.' },
            { name: shoulderMovement, sets: 3, targetReps: '8-12', restSeconds: 90, notes: 'Keep core tight and avoid hyperextending lower back.' },
            { name: isolationMovement, sets: 3, targetReps: '12-15', restSeconds: 60, notes: 'Control the descent, lead with elbows.' }
          ]
        },
        {
          dayNumber: 2,
          name: 'Day 2 — Pull (Back, Rear Delts, Biceps)',
          exercises: [
            { name: rowMovement, sets: 3, targetReps: '8-12', restSeconds: 120, notes: 'Drive elbows back and squeeze shoulder blades.' },
            { name: 'Pull-ups / Lat Pulldowns', sets: 3, targetReps: '6-10', restSeconds: 90, notes: 'Full hang at bottom, chin over bar.' },
            { name: 'Bicep Curls', sets: 3, targetReps: '10-14', restSeconds: 60, notes: 'Keep elbows pinned to your sides.' }
          ]
        },
        {
          dayNumber: 3,
          name: 'Day 3 — Legs & Core',
          exercises: [
            { name: legMovement, sets: 3, targetReps: '8-12', restSeconds: 150, notes: 'Hit parallel depth with knees tracking toes.' },
            { name: hingeMovement, sets: 3, targetReps: '8-12', restSeconds: 120, notes: 'Hinge at the hips, feel hamstring stretch.' },
            { name: 'Plank / Core Hold', sets: 3, targetReps: '45-60 sec', restSeconds: 60, notes: 'Brace core as if expecting a punch.' }
          ]
        }
      ];
    } else {
      programName = `${daysPerWeek}-Day Full Body Foundation`;
      for (let i = 1; i <= daysPerWeek; i++) {
        days.push({
          dayNumber: i,
          name: `Day ${i} — Full Body Routine`,
          exercises: [
            { name: pressMovement, sets: 3, targetReps: '8-12', restSeconds: 120, notes: 'Prioritize strict form before increasing load.' },
            { name: legMovement, sets: 3, targetReps: '8-12', restSeconds: 120, notes: 'Control the descent.' },
            { name: rowMovement, sets: 3, targetReps: '8-12', restSeconds: 90, notes: 'Full scapular retraction.' },
            { name: shoulderMovement, sets: 2, targetReps: '10-12', restSeconds: 90, notes: 'Maintain neutral spine.' }
          ]
        });
      }
    }
  } else if (daysPerWeek === 4) {
    // 4-Day Upper / Lower Split
    programName = `4-Day Upper / Lower ${goal} Split`;
    days = [
      {
        dayNumber: 1,
        name: 'Day 1 — Upper Body Strength',
        exercises: [
          { name: pressMovement, sets: 4, targetReps: '6-8', restSeconds: 150, notes: 'Primary compound press.' },
          { name: rowMovement, sets: 4, targetReps: '6-8', restSeconds: 120, notes: 'Primary horizontal pull.' },
          { name: shoulderMovement, sets: 3, targetReps: '8-10', restSeconds: 90, notes: 'Vertical press.' },
          { name: isolationMovement, sets: 3, targetReps: '12-15', restSeconds: 60, notes: 'Lateral deltoid isolation.' }
        ]
      },
      {
        dayNumber: 2,
        name: 'Day 2 — Lower Body & Posterior Chain',
        exercises: [
          { name: legMovement, sets: 4, targetReps: '6-8', restSeconds: 180, notes: 'Squat pattern.' },
          { name: hingeMovement, sets: 3, targetReps: '8-10', restSeconds: 120, notes: 'Hamstring and glute emphasis.' },
          { name: 'Calf Raises', sets: 3, targetReps: '12-15', restSeconds: 60, notes: 'Pause 2 seconds at peak contraction.' }
        ]
      },
      {
        dayNumber: 3,
        name: 'Day 3 — Upper Body Hypertrophy',
        exercises: [
          { name: 'Incline Dumbbell Press', sets: 3, targetReps: '8-12', restSeconds: 120, notes: 'Upper chest focus at 30-degree incline.' },
          { name: 'Lat Pulldowns / Pull-ups', sets: 3, targetReps: '8-12', restSeconds: 90, notes: 'Vertical pull.' },
          { name: 'Dumbbell Lateral Raise', sets: 3, targetReps: '12-15', restSeconds: 60, notes: 'High volume lateral shoulder stimulation.' },
          { name: 'Tricep Rope Pushdowns', sets: 3, targetReps: '10-14', restSeconds: 60, notes: 'Full elbow extension.' }
        ]
      },
      {
        dayNumber: 4,
        name: 'Day 4 — Lower Body & Core Hypertrophy',
        exercises: [
          { name: 'Bulgarian Split Squats', sets: 3, targetReps: '10-12', restSeconds: 90, notes: 'Unilateral quad and glute focus.' },
          { name: 'Leg Curls / Glute Ham Raise', sets: 3, targetReps: '10-12', restSeconds: 90, notes: 'Hamstring isolation.' },
          { name: 'Hanging Leg Raises / Planks', sets: 3, targetReps: '12-15', restSeconds: 60, notes: 'Core stabilization.' }
        ]
      }
    ];
  } else {
    // 5-6 Day Push/Pull/Legs or Bodypart Split — uses REAL exercise names
    programName = `${daysPerWeek}-Day Targeted ${goal} Program`;

    const splitExerciseMap = {
      'Push': [
        { name: pressMovement, sets: 4, targetReps: '6-8', restSeconds: 150, notes: 'Primary compound press — full range of motion.' },
        { name: 'Incline Dumbbell Press', sets: 3, targetReps: '8-10', restSeconds: 90, notes: 'Upper chest focus at 30-degree incline.' },
        { name: shoulderMovement, sets: 3, targetReps: '8-10', restSeconds: 90, notes: 'Brace core, press vertically.' },
        { name: isolationMovement, sets: 3, targetReps: '12-15', restSeconds: 60, notes: 'Lead with elbows, controlled descent.' }
      ],
      'Pull': [
        { name: rowMovement, sets: 4, targetReps: '8-10', restSeconds: 120, notes: 'Drive elbows back, full scapular retraction.' },
        { name: 'Pull-ups / Lat Pulldowns', sets: 3, targetReps: '8-12', restSeconds: 90, notes: 'Full stretch at top, chin over bar.' },
        { name: 'Face Pull', sets: 3, targetReps: '15-20', restSeconds: 60, notes: 'Rear delt and rotator cuff health.' },
        { name: 'Bicep Curls', sets: 3, targetReps: '10-14', restSeconds: 60, notes: 'Keep elbows pinned to sides.' }
      ],
      'Legs': [
        { name: legMovement, sets: 4, targetReps: '6-8', restSeconds: 180, notes: 'Hit parallel depth, knees tracking toes.' },
        { name: hingeMovement, sets: 3, targetReps: '8-10', restSeconds: 120, notes: 'Hinge at hips, feel hamstring stretch.' },
        { name: 'Leg Press', sets: 3, targetReps: '10-12', restSeconds: 90, notes: 'Controlled descent, no knee lockout.' },
        { name: 'Standing Calf Raise', sets: 4, targetReps: '12-15', restSeconds: 60, notes: '2-second pause at full stretch.' }
      ],
      'Upper Body': [
        { name: pressMovement, sets: 3, targetReps: '8-10', restSeconds: 120, notes: 'Compound pressing movement.' },
        { name: rowMovement, sets: 3, targetReps: '8-10', restSeconds: 90, notes: 'Horizontal pull — squeeze shoulder blades.' },
        { name: isolationMovement, sets: 3, targetReps: '12-15', restSeconds: 60, notes: 'Lateral deltoid isolation.' },
        { name: 'Cable Triceps Pushdown', sets: 3, targetReps: '10-14', restSeconds: 60, notes: 'Full elbow extension.' }
      ],
      'Lower Body': [
        { name: legMovement, sets: 4, targetReps: '8-10', restSeconds: 150, notes: 'Primary lower body compound.' },
        { name: hingeMovement, sets: 3, targetReps: '8-10', restSeconds: 120, notes: 'Posterior chain emphasis.' },
        { name: 'Bulgarian Split Squat', sets: 3, targetReps: '10-12', restSeconds: 90, notes: 'Unilateral quad and glute focus.' },
        { name: 'Standing Calf Raise', sets: 3, targetReps: '12-15', restSeconds: 60, notes: 'Full range of motion.' }
      ],
      'Conditioning & Core': [
        { name: 'Plank / Core Hold', sets: 3, targetReps: '45-60 sec', restSeconds: 60, notes: 'Brace core as if expecting impact.' },
        { name: 'Hanging Knee / Leg Raise', sets: 3, targetReps: '12-15', restSeconds: 60, notes: 'Control the swing, posterior pelvic tilt at top.' },
        { name: 'Cable Woodchopper', sets: 3, targetReps: '12-15 per side', restSeconds: 60, notes: 'Rotate through thoracic spine.' }
      ]
    };

    const splits = ['Push', 'Pull', 'Legs', 'Upper Body', 'Lower Body', 'Conditioning & Core'];
    for (let i = 0; i < daysPerWeek; i++) {
      const splitType = splits[i % splits.length];
      days.push({
        dayNumber: i + 1,
        name: `Day ${i + 1} — ${splitType}`,
        exercises: splitExerciseMap[splitType] || splitExerciseMap['Push']
      });
    }
  }

  return {
    name: programName,
    goal,
    daysPerWeek,
    experience,
    equipment,
    days
  };
}

/**
 * Validates the raw JSON output from the AI to ensure complete integrity.
 * 
 * @param {Object} data 
 * @returns {Object} Clean validated workout program object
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

      if (!ex.name || typeof ex.name !== 'string' || ex.name.trim().length === 0) {
        throw new Error(`Invalid exercise name at Day ${i + 1}, index ${j + 1}.`);
      }

      const sets = Number(ex.sets);
      if (isNaN(sets) || sets < 1 || sets > 20) {
        throw new Error(`Invalid sets count for "${ex.name}" (must be between 1 and 20).`);
      }

      const targetReps = ex.targetReps ? String(ex.targetReps).trim() : '8-12';
      const restSeconds = Number(ex.restSeconds) >= 0 ? Number(ex.restSeconds) : 90;
      const notes = ex.notes ? String(ex.notes).trim() : '';

      validatedExercises.push({
        name: ex.name.trim(),
        sets: Math.round(sets),
        targetReps,
        restSeconds: Math.round(restSeconds),
        notes
      });
    }

    validatedDays.push({
      dayNumber: Number(day.dayNumber) || (i + 1),
      name: day.name.trim(),
      exercises: validatedExercises
    });
  }

  return {
    name: data.name.trim(),
    goal: data.goal ? String(data.goal).trim() : 'General Fitness',
    daysPerWeek: validatedDays.length,
    days: validatedDays
  };
}

/**
 * Generates and saves an evidence-grounded, structured workout program for a user.
 * 
 * Pipeline:
 * 1. Retrieve user profile.
 * 2. Retrieve relevant training RAG documents (progressive overload, splits, volume).
 * 3. Invoke LLM in JSON mode with grounded context.
 * 4. Validate output schema strictly.
 * 5. Mark previous user programs as inactive, persist new program to MongoDB.
 * 
 * @param {string} userId - MongoDB User ID
 * @returns {Promise<Object>} Saved WorkoutProgram document
 */
async function generateWorkoutProgram(userId) {
  if (!userId) {
    throw new Error('User ID is required to generate a workout program.');
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new Error('User profile not found in database.');
  }

  // 1. Retrieve relevant RAG evidence for workout generation
  const searchQuery = `Workout programming ${user.goal} ${user.experience} training volume progressive overload rest periods`;
  let retrievedChunks = [];
  try {
    retrievedChunks = await retrievalService.retrieveRelevantKnowledge(searchQuery, {
      topK: 4,
      threshold: 0.25,
      category: 'training'
    });
  } catch (err) {
    console.warn('RAG retrieval warning in workout generation:', err.message);
  }

  const ragEvidence = retrievalService.formatRetrievedContext(retrievedChunks);

  let programData = null;

  // 2. Call LLM provider if configured
  if (llmProvider.isConfigured()) {
    try {
      const systemPrompt = 'You are Arc, a precision strength and conditioning programming AI. You output strict JSON only matching the exact requested schema.';
      const prompt = `You are Arc's expert exercise physiologist and strength coach.
Generate a structured, evidence-based weekly workout program tailored exactly to the following user profile and scientific evidence:

### User Profile:
- Goal: ${user.goal || 'General Fitness'}
- Experience Level: ${user.experience || 'Beginner'}
- Training Frequency: ${user.daysPerWeek || 3} days per week
- Body Weight: ${user.weight ? `${user.weight} kg` : 'Not specified'}
- Available Equipment: ${(Array.isArray(user.equipment) && user.equipment.length > 0) ? user.equipment.join(', ') : 'Standard Gym (Barbells, Dumbbells, Cables, Benches)'}

### Scientific Evidence Base (RAG Grounding):
${ragEvidence || 'Apply 10-20 weekly sets per muscle group, 2-3 min rest for compound lifts, 1-2 min for isolation, and progressive overload.'}

### Output Requirements:
You MUST respond with valid, structured JSON ONLY matching this exact schema:
{
  "name": "Program Name (e.g. 4-Day Upper/Lower Hypertrophy)",
  "goal": "${user.goal || 'General Fitness'}",
  "daysPerWeek": ${user.daysPerWeek || 3},
  "days": [
    {
      "dayNumber": 1,
      "name": "Day 1 — Name (e.g. Upper Body Power)",
      "exercises": [
        {
          "name": "Exercise Name",
          "sets": 3,
          "targetReps": "8-12",
          "restSeconds": 120,
          "notes": "Coaching cue or execution tip"
        }
      ]
    }
  ]
}

Include exactly ${user.daysPerWeek || 3} workout days. Choose exercises strictly compatible with their available equipment.`;

      const parsed = await llmProvider.generateStructuredJSON({
        systemPrompt,
        prompt,
        temperature: 0.4,
        maxTokens: 1800
      });

      if (parsed) {
        programData = validateWorkoutProgramData(parsed);
      }
    } catch (llmError) {
      console.error('LLM Workout Generation error (falling back to deterministic builder):', llmError.message);
    }
  }

  // Fallback if LLM was skipped or failed
  if (!programData) {
    const fallbackRaw = generateDeterministicFallbackProgram(user);
    programData = validateWorkoutProgramData(fallbackRaw);
  }

  // Safety Constraint Engine: Filter and substitute contraindicated movements based on user health limitations
  const { filterWorkoutCandidate } = require('./safetyConstraintEngine');
  if (user.healthConstraints) {
    const safetyResult = filterWorkoutCandidate(programData, user.healthConstraints);
    programData = safetyResult.workout;
  }

  // 3. Deactivate any previous active programs for this user
  await WorkoutProgram.updateMany({ userId: user._id, isActive: true }, { isActive: false });

  // 4. Save new WorkoutProgram in MongoDB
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
  validateWorkoutProgramData,
  generateDeterministicFallbackProgram
};

