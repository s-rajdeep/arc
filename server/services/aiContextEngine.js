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

    // 3. Active Routine
    const activeRoutine = await Routine.findOne({ userId, isActive: true });
    if (activeRoutine) {
      const dayNames = (activeRoutine.days || []).map(d => `${d.name} (${d.exercises?.length || 0} exercises)`).join(', ');
      routineContext = `=== ACTIVE SAVED ROUTINE ===\n• Split: ${activeRoutine.name} (${activeRoutine.splitType})\n• Scheduled Days: ${dayNames}\n============================`;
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
2. If the user asks about progress, refer specifically to their actual logged weights and reps.
3. If health constraints are present, prioritize safety, explain contraindications gently, and never give dangerous advice.
4. Arc is an AI coach, NOT a medical doctor. Never diagnose illnesses or claim medical clearance.
5. Provide clear, direct, actionable, and encouraging coaching advice.`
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
