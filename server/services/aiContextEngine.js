const User = require('../models/User');
const Routine = require('../models/Routine');
const { retrieveRelevantKnowledge, formatRetrievedContext } = require('./retrievalService');
const { formatWorkoutHistoryForAI } = require('./workoutHistoryService');
const { getUserDataSnapshot, formatDataSnapshotForPrompt } = require('./dataQueryService');
const { buildSafetyPromptInstructions } = require('./safetyConstraintEngine');

/**
 * Modular Context Assembly Engine
 */
exports.assembleAIContext = async ({ userId, message, isDataQuery = false }) => {
  let profileContext = '';
  let healthSafetyContext = '';
  let historyContext = '';
  let dataSnapshotContext = '';
  let routineContext = '';
  let evidenceContext = '';
  let sources = [];

  let user = null;
  if (userId) {
    user = await User.findById(userId);
  }

  // 1. User Profile Context
  if (user) {
    const profileParts = [
      `• Name: ${user.name}`,
      `• Goal: ${user.goal || 'General Fitness'}`,
      `• Experience Level: ${user.experience || 'Beginner'}`,
      `• Training Frequency: ${user.daysPerWeek || 3} days/week`,
      `• Dietary Preference: ${user.diet || 'No Preference'}`
    ];
    if (user.dietaryRestrictions) profileParts.push(`• Dietary Restrictions/Allergies: ${user.dietaryRestrictions}`);
    if (user.age) profileParts.push(`• Age: ${user.age}`);
    if (user.height) profileParts.push(`• Height: ${user.height} cm`);
    if (user.weight) profileParts.push(`• Body Weight: ${user.weight} kg`);
    if (user.equipment && user.equipment.length > 0) {
      profileParts.push(`• Available Equipment: ${user.equipment.join(', ')}`);
    }

    profileContext = `=== USER PROFILE ===\n${profileParts.join('\n')}\n====================`;

    // 2. Health & Safety Constraints
    if (user.healthConstraints) {
      healthSafetyContext = buildSafetyPromptInstructions(user.healthConstraints);
    }

    // 3. Active Routine / Workout Program
    let activeRoutine = await Routine.findOne({ userId, isActive: true });
    let activeProgram = null;
    if (!activeRoutine) {
      const WorkoutProgram = require('../models/WorkoutProgram');
      activeProgram = await WorkoutProgram.findOne({ userId, isActive: true });
    }

    const WorkoutSession = require('../models/WorkoutSession');
    const lastSession = await WorkoutSession.findOne({ userId }).sort({ date: -1 });

    if (activeRoutine) {
      const daySummaries = (activeRoutine.days || []).map(d => {
        const exList = (d.exercises || []).map(e => `${e.exerciseName} (${e.sets}x${e.targetReps})`).join(', ');
        return `  • Day ${d.dayNumber}: ${d.name}${exList ? ` [Exercises: ${exList}]` : ''}`;
      }).join('\n');

      const lastTrainedInfo = lastSession
        ? `• Last Logged Workout: "${lastSession.workoutDayName}" on ${new Date(lastSession.date).toISOString().split('T')[0]}`
        : '• Last Logged Workout: No workouts logged yet.';

      routineContext = `=== ACTIVE SAVED ROUTINE ===\n• Routine Name: ${activeRoutine.name} (${activeRoutine.splitType || 'Custom Split'}, ${activeRoutine.daysPerWeek || (activeRoutine.days ? activeRoutine.days.length : 3)} days/week)\n${lastTrainedInfo}\n• Routine Days & Prescribed Movements:\n${daySummaries}\n============================`;
    } else if (activeProgram) {
      const daySummaries = (activeProgram.days || []).map(d => {
        const exList = (d.exercises || []).map(e => `${e.name} (${e.sets}x${e.targetReps})`).join(', ');
        return `  • Day ${d.dayNumber}: ${d.name}${exList ? ` [Exercises: ${exList}]` : ''}`;
      }).join('\n');

      const lastTrainedInfo = lastSession
        ? `• Last Logged Workout: "${lastSession.workoutDayName}" on ${new Date(lastSession.date).toISOString().split('T')[0]}`
        : '• Last Logged Workout: No workouts logged yet.';

      routineContext = `=== ACTIVE SAVED ROUTINE ===\n• Program Name: ${activeProgram.name} (Goal: ${activeProgram.goal || 'General Fitness'}, ${activeProgram.daysPerWeek || (activeProgram.days ? activeProgram.days.length : 3)} days/week)\n${lastTrainedInfo}\n• Program Days & Prescribed Movements:\n${daySummaries}\n============================`;
    }

    // 4. Relevant Workout Performance History
    try {
      historyContext = await formatWorkoutHistoryForAI(userId, message);
    } catch (err) {
      console.error('Error fetching workout history context:', err);
    }

    // 5. Relevant Nutrition Information Context
    try {
      const Nutrition = require('../models/Nutrition');
      const recentMeals = await Nutrition.find({ userId }).sort({ date: -1 }).limit(4);
      if (recentMeals && recentMeals.length > 0) {
        const mealSummaries = recentMeals.map(m => 
          `• ${m.mealName} (${new Date(m.date).toLocaleDateString()}): ${m.totalCalories} kcal, ${m.totalProtein}g protein, ${m.totalCarbs}g carbs, ${m.totalFat}g fat`
        ).join('\n');
        historyContext = (historyContext ? `${historyContext}\n\n` : '') +
          `=== RECENT LOGGED NUTRITION ===\n${mealSummaries}\n==============================`;
      }
    } catch (nutErr) {
      console.error('Error fetching nutrition context for AI:', nutErr.message);
    }

    // 6. Data Snapshot for "Ask About My Data" or performance queries
    const isDataQuestion = isDataQuery || 
      /bench|squat|deadlift|pr|progress|stalled|improve|volume|consistent|consistency|month|week|trend|data/i.test(message || '');

    if (isDataQuestion) {
      try {
        const snapshot = await getUserDataSnapshot(userId);
        dataSnapshotContext = formatDataSnapshotForPrompt(snapshot);
      } catch (err) {
        console.error('Error creating data snapshot:', err);
      }
    }
  }

  // 6. RAG Knowledge Retrieval (Fitness + Safety)
  try {
    const chunks = await retrieveRelevantKnowledge(message, { topK: 3 });
    if (chunks && chunks.length > 0) {
      evidenceContext = formatRetrievedContext(chunks);
      sources = chunks.map(c => ({
        title: c.title,
        category: c.category,
        topic: c.topic,
        source: c.source || '',
        sourceUrl: c.sourceUrl || '',
        similarity: c.similarity
      }));
    }
  } catch (err) {
    console.error('Error retrieving RAG knowledge chunks:', err);
  }


  // Assemble Master System Prompt
  const promptSections = [
    `You are Arc, an elite, evidence-based AI fitness and nutrition coach.
You provide intelligent, individualized, science-backed guidance grounded in peer-reviewed exercise science and sports nutrition.

BEHAVIORAL GUIDELINES:
1. Always ground advice in the user's actual profile, active routine, and logged workout history.
2. If the user asks "What should I train today?" or asks what workout to do, ALWAYS prioritize and reference their active routine/split (identifying the next day in their cycle based on their last logged session) rather than inventing a generic session from their profile goal.
3. If the user asks about progress or PRs, refer specifically to their actual logged weights, reps, and verified PRs.
4. If health constraints or joint sensitivities are present, strictly avoid contraindicated movements, explain reasons gently, and prioritize safety.
5. Arc is an AI coach, NOT a medical doctor. Never diagnose illnesses or claim medical clearance.
6. Provide clear, direct, actionable, and encouraging coaching advice.`
  ];

  if (profileContext) promptSections.push(profileContext);
  if (healthSafetyContext) promptSections.push(healthSafetyContext);
  if (routineContext) promptSections.push(routineContext);
  if (dataSnapshotContext) promptSections.push(dataSnapshotContext);
  if (historyContext) promptSections.push(historyContext);
  if (evidenceContext) promptSections.push(evidenceContext);

  const systemPrompt = promptSections.join('\n\n');

  return {
    systemPrompt,
    sources,
    user
  };
};
