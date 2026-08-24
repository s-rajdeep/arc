const llmProvider = require('./providers/llmProvider');
const retrievalService = require('./retrievalService');
const workoutHistoryService = require('./workoutHistoryService');
const { assembleAIContext } = require('./aiContextEngine');
const { getUserDataSnapshot } = require('./dataQueryService');

/**
 * Arc AI Coaching Service (Powered by Google Gemini & Context Engine)
 */

/**
 * Formats conversation history window and strips invalid / duplicate entries
 */
function formatConversationHistory(history, maxTurns = 8) {
  if (!Array.isArray(history) || history.length === 0) {
    return [];
  }

  return history
    .filter(msg => {
      if (!msg) return false;
      const text = typeof msg.content === 'string' ? msg.content : typeof msg.text === 'string' ? msg.text : '';
      return text.trim().length > 0;
    })
    .slice(-maxTurns)
    .map(msg => {
      const text = typeof msg.content === 'string' ? msg.content : typeof msg.text === 'string' ? msg.text : '';
      const role = (msg.role === 'assistant' || msg.role === 'model') ? 'assistant' : 'user';
      return {
        role,
        content: text.trim()
      };
    });
}

/**
 * Generates an AI coach response using Modular AI Context + RAG + Health Constraints
 */
async function generateCoachResponse({ user, userId, message, history = [], isDataQuery = false }) {
  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    throw new Error('Message cannot be empty.');
  }

  const targetUserId = user ? user._id : userId;
  const cleanMessage = message.trim();

  // Assemble comprehensive context via modular AI context engine
  const { systemPrompt, sources } = await assembleAIContext({
    userId: targetUserId,
    message: cleanMessage,
    isDataQuery
  });

  const recentHistory = formatConversationHistory(history);

  try {
    const reply = await llmProvider.generateChatCompletion({
      systemPrompt,
      message: cleanMessage,
      history: recentHistory,
      temperature: 0.7,
      maxTokens: 900
    });

    return {
      message: reply,
      sources,
      retrievedCount: sources.length
    };
  } catch (error) {
    console.error('LLM Coach Generation Error:', error.message || error);
    throw new Error(error.message || 'Failed to generate response from AI coach.');
  }
}

/**
 * Generate an evidence-grounded Weekly Review based on actual stored user data
 */
async function generateWeeklyReview(userId) {
  if (!userId) {
    throw new Error('User ID is required to generate a weekly review.');
  }

  const snapshot = await getUserDataSnapshot(userId);
  if (!snapshot || snapshot.totalWorkoutsAllTime === 0) {
    return {
      success: true,
      summary: 'No workout sessions logged yet. Complete your first session to unlock your weekly review!',
      stats: snapshot
    };
  }

  const systemPrompt = `You are Arc, an elite evidence-based fitness and sports science AI. Generate concise, encouraging, data-grounded weekly coaching reviews. Never fabricate statistics.`;

  const prompt = `Generate a concise, inspiring, evidence-based "Your Week in Arc" coaching review using the user's actual stored performance data:
${JSON.stringify(snapshot, null, 2)}

FORMAT YOUR RESPONSE IN CLEAN MARKDOWN:
### 🏆 Your Week in Arc
- **Workouts Completed**: (e.g. ${snapshot.workoutsLast7Days} sessions this week)
- **Consistency**: (Evaluate consistency vs target)
- **Verified PRs & Milestones**: (List PRs achieved if any)
- **Training Volume**: (Acknowledge volume lifted: ${snapshot.totalVolumeKg30Days.toLocaleString()} kg)
- **Progress Assessment**: (Evaluate upper/lower pressing or pulling progress)
- **🎯 Focus for Next Week**: (2 concrete, actionable progression recommendations)

Ground all numbers strictly in the provided data.`;

  try {
    const review = await llmProvider.generateChatCompletion({
      systemPrompt,
      message: prompt,
      history: [],
      temperature: 0.6,
      maxTokens: 700
    });

    return {
      success: true,
      review: review || 'Weekly review generated.',
      snapshot
    };
  } catch (err) {
    console.error('Weekly review error:', err);
    throw new Error('Failed to synthesize weekly review.');
  }
}

/**
 * Formats a user profile into a clean, structured context string
 */
function formatUserProfileContext(user) {
  if (!user) return 'No user profile available.';
  const parts = [];
  if (user.name) parts.push(`- Name: ${user.name}`);
  if (user.age) parts.push(`- Age: ${user.age} years old`);
  if (user.height) parts.push(`- Height: ${user.height} cm`);
  if (user.weight) parts.push(`- Weight: ${user.weight} kg`);
  if (user.goal) parts.push(`- Primary Goal: ${user.goal}`);
  if (user.experience) parts.push(`- Experience Level: ${user.experience}`);
  if (user.daysPerWeek) parts.push(`- Training Frequency: ${user.daysPerWeek} days per week`);
  if (user.diet) parts.push(`- Dietary Preference: ${user.diet}`);
  if (user.equipment && Array.isArray(user.equipment) && user.equipment.length > 0) {
    parts.push(`- Available Equipment: ${user.equipment.join(', ')}`);
  }
  if (user.dietaryRestrictions) {
    parts.push(`- Dietary Restrictions: ${user.dietaryRestrictions}`);
  }
  return parts.join('\n');
}

/**
 * Constructs system prompt
 */
function buildSystemPrompt(user, retrievedChunks = [], workoutHistoryContext = '') {
  const userContext = formatUserProfileContext(user);
  const retrievedContext = retrievalService.formatRetrievedContext(retrievedChunks);

  return `You are Arc, an intelligent, empathetic, and evidence-based AI fitness and nutrition coach.
Arc is an AI coach, NOT a medical doctor. Never diagnose illnesses or claim medical clearance.
### Current User Profile:
${user ? userContext : 'No user profile is currently set.'}
### Recent Workout History & Logged Performance:
${workoutHistoryContext || 'No recent workout history recorded.'}
### Retrieved Fitness & Nutrition Knowledge (Evidence Base):
${retrievedContext}
### Evidence-Based Grounding & Anti-Hallucination Rules:
- Only cite retrieved evidence when discussing specific science findings.
- Do not fabricate research papers or authors.
### Progressive Overload & Coaching Directives:
- Reference actual logged performance and recommend progressive overload when appropriate.
- Never prescribe contraindicated exercises or compromise safety.`;
}

/**
 * Extracts deduplicated source metadata from retrieved knowledge chunks
 */
function extractSourceAttribution(retrievedChunks) {
  if (!Array.isArray(retrievedChunks) || retrievedChunks.length === 0) {
    return [];
  }

  const seen = new Set();
  const sources = [];

  for (const chunk of retrievedChunks) {
    const key = `${chunk.title}_${chunk.topic}`;
    if (!seen.has(key)) {
      seen.add(key);
      sources.push({
        title: chunk.title,
        category: chunk.category,
        topic: chunk.topic,
        source: chunk.source || '',
        sourceUrl: chunk.sourceUrl || '',
        similarity: chunk.similarity
      });
    }
  }

  return sources;
}

module.exports = {
  formatUserProfileContext,
  buildSystemPrompt,
  formatConversationHistory,
  extractSourceAttribution,
  generateCoachResponse,
  generateWeeklyReview
};
