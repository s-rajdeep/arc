const OpenAI = require('openai');
const retrievalService = require('./retrievalService');
const workoutHistoryService = require('./workoutHistoryService');
const { assembleAIContext } = require('./aiContextEngine');
const { getUserDataSnapshot } = require('./dataQueryService');

/**
 * Arc AI Coaching Service (Enhanced with Health Safety, PRs, and Adaptive Review)
 */

// Initialize OpenAI client lazily
let openaiClient = null;

function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured in server environment variables.');
  }

  if (!openaiClient || openaiClient.apiKey !== apiKey) {
    openaiClient = new OpenAI({ apiKey });
  }

  return openaiClient;
}

/**
 * Formats conversation history window
 */
function formatConversationHistory(history, maxTurns = 8) {
  if (!Array.isArray(history) || history.length === 0) {
    return [];
  }

  return history
    .filter(msg => msg && (msg.role === 'user' || msg.role === 'assistant') && typeof msg.content === 'string' && msg.content.trim().length > 0)
    .slice(-maxTurns)
    .map(msg => ({
      role: msg.role,
      content: msg.content.trim()
    }));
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

  const client = getOpenAIClient();
  const recentHistory = formatConversationHistory(history);

  const messages = [
    { role: 'system', content: systemPrompt },
    ...recentHistory,
    { role: 'user', content: cleanMessage }
  ];

  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  try {
    const completion = await client.chat.completions.create({
      model,
      messages,
      temperature: 0.7,
      max_tokens: 900,
    });

    const reply = completion.choices?.[0]?.message?.content;

    if (!reply) {
      throw new Error('No response returned from the AI model.');
    }

    return {
      message: reply.trim(),
      sources,
      retrievedCount: sources.length
    };
  } catch (error) {
    console.error('OpenAI API Error:', error.message || error);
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

  const client = getOpenAIClient();
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  const prompt = `You are Arc. Generate a concise, inspiring, evidence-based "Your Week in Arc" coaching review using the user's actual stored performance data:
${JSON.stringify(snapshot, null, 2)}

FORMAT YOUR RESPONSE IN CLEAN MARKDOWN:
### 🏆 Your Week in Arc
- **Workouts Completed**: (e.g. ${snapshot.workoutsLast7Days} sessions this week)
- **Consistency**: (Evaluate consistency vs target)
- **Verified PRs & Milestones**: (List PRs achieved if any)
- **Training Volume**: (Acknowledge volume lifted: ${snapshot.totalVolumeKg30Days.toLocaleString()} kg)
- **Progress Assessment**: (Evaluate upper/lower pressing or pulling progress)
- **🎯 Focus for Next Week**: (2 concrete, actionable progression recommendations)

Do NOT fabricate fake stats. Ground all numbers strictly in the provided data.`;

  try {
    const completion = await client.chat.completions.create({
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.6,
      max_tokens: 700
    });

    return {
      success: true,
      review: completion.choices?.[0]?.message?.content || 'Weekly review generated.',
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
  return parts.join('\n');
}

/**
 * Constructs legacy system prompt
 */
function buildSystemPrompt(user, retrievedChunks = [], workoutHistoryContext = '') {
  const userContext = formatUserProfileContext(user);
  const retrievedContext = retrievalService.formatRetrievedContext(retrievedChunks);

  return `You are Arc, an intelligent, empathetic, and evidence-based AI fitness and nutrition coach.
### Current User Profile:
${user ? userContext : 'No user profile is currently set.'}
### Recent Workout History & Logged Performance:
${workoutHistoryContext || 'No recent workout history recorded.'}
### Retrieved Fitness & Nutrition Knowledge (Evidence Base):
${retrievedContext}`;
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


