const OpenAI = require('openai');

/**
 * Arc AI Coaching Service
 * 
 * Provides personalized fitness and nutrition coaching using LLM chat completions.
 * Injects structured user profile data and recent conversation context into the prompt.
 * 
 * Note: RAG (Retrieval-Augmented Generation) knowledge retrieval will be integrated here on Day 4.
 */

// Initialize OpenAI client lazily or when API key is available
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
 * Formats a user profile into a clean, structured context string for the AI prompt.
 * Only includes relevant profile fields to avoid extraneous data.
 * 
 * @param {Object} user - User document from MongoDB
 * @returns {string} Formatted profile context
 */
function formatUserProfileContext(user) {
  if (!user) {
    return 'No user profile available.';
  }

  const parts = [];

  if (user.name) parts.push(`- Name: ${user.name}`);
  if (user.age) parts.push(`- Age: ${user.age} years old`);
  if (user.height) parts.push(`- Height: ${user.height} cm`);
  if (user.weight) parts.push(`- Weight: ${user.weight} kg`);
  if (user.goal) parts.push(`- Primary Goal: ${user.goal}`);
  if (user.experience) parts.push(`- Experience Level: ${user.experience}`);
  if (user.daysPerWeek) parts.push(`- Training Frequency: ${user.daysPerWeek} days per week`);
  
  if (Array.isArray(user.equipment) && user.equipment.length > 0) {
    parts.push(`- Available Equipment: ${user.equipment.join(', ')}`);
  } else {
    parts.push('- Available Equipment: Not specified');
  }

  if (user.diet) parts.push(`- Dietary Preference: ${user.diet}`);
  if (user.dietaryRestrictions && user.dietaryRestrictions.trim()) {
    parts.push(`- Dietary Restrictions / Notes: ${user.dietaryRestrictions.trim()}`);
  }

  return parts.join('\n');
}

/**
 * Constructs the system prompt for Arc AI Coach.
 * 
 * @param {Object} user - User document from MongoDB
 * @returns {string} System prompt string
 */
function buildSystemPrompt(user) {
  const userContext = formatUserProfileContext(user);

  return `You are Arc, an intelligent, empathetic, and evidence-based AI fitness and nutrition coach.
Your mission is to provide personalized, actionable, and science-grounded workout and nutrition advice tailored to the user's specific profile and goals.

${user ? `### Current User Profile:\n${userContext}` : 'No user profile is currently set.'}

### Coaching Guidelines & Behavior:
1. **Personalization**: Always consider the user's profile above (goal, weight, height, experience level, training days, available equipment, and dietary preferences) when answering.
   - For nutrition/protein queries: Calculate protein recommendations using their actual weight (kg) and goal (e.g., 1.6–2.2g/kg for muscle gain/strength/fat loss with resistance training).
   - For workout queries: Structure splits matching their available days per week and equipment.
   - For dietary guidance: Respect their diet preference (e.g., Vegetarian, Vegan, Keto, etc.) and restrictions.
2. **Tone & Style**: Warm, motivating, direct, and knowledgeable. Communicate like an expert coach. Avoid generic filler.
3. **Clarity**: Keep answers structured, practical, and easy to read. Use bullet points or concise sections where helpful.
4. **Safety & Medical Disclaimers**:
   - You are a fitness coach, NOT a medical doctor.
   - Do NOT diagnose medical conditions, diseases, or injuries.
   - If the user asks about acute pain, injuries, or medical conditions, advise them to consult a qualified healthcare provider or physical therapist.
   - Never recommend extreme starvation diets, dangerous dehydration protocols, or unsafe training habits.
5. **Honesty**: If you are unsure or if a topic lacks scientific consensus, state so honestly. Do not invent fake research or citations.
6. **No AI Clichés**: Avoid starting your messages with "As an AI..." or "As an AI language model..." unless strictly relevant. Speak naturally as Arc.`;
}

/**
 * Validates and sanitizes recent conversation history turns.
 * Limits history to the last N messages to prevent excessive token usage.
 * 
 * @param {Array} history - Array of { role: 'user'|'assistant', content: string }
 * @param {number} maxTurns - Maximum number of recent messages to retain
 * @returns {Array} Sanitized message array for LLM
 */
function formatConversationHistory(history, maxTurns = 8) {
  if (!Array.isArray(history) || history.length === 0) {
    return [];
  }

  const validMessages = history
    .filter(msg => msg && (msg.role === 'user' || msg.role === 'assistant') && typeof msg.content === 'string' && msg.content.trim().length > 0)
    .slice(-maxTurns)
    .map(msg => ({
      role: msg.role,
      content: msg.content.trim()
    }));

  return validMessages;
}

/**
 * Generates an AI coach response using OpenAI Chat Completions.
 * 
 * @param {Object} options
 * @param {Object} options.user - User document from MongoDB
 * @param {string} options.message - User's current message
 * @param {Array} [options.history] - Optional conversation history
 * @returns {Promise<string>} AI coach response text
 */
async function generateCoachResponse({ user, message, history = [] }) {
  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    throw new Error('Message cannot be empty.');
  }

  const client = getOpenAIClient();
  const systemPrompt = buildSystemPrompt(user);
  const recentHistory = formatConversationHistory(history);

  const messages = [
    { role: 'system', content: systemPrompt },
    ...recentHistory,
    { role: 'user', content: message.trim() }
  ];

  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  try {
    const completion = await client.chat.completions.create({
      model,
      messages,
      temperature: 0.7,
      max_tokens: 800,
    });

    const reply = completion.choices?.[0]?.message?.content;

    if (!reply) {
      throw new Error('No response returned from the AI model.');
    }

    return reply.trim();
  } catch (error) {
    console.error('OpenAI API Error:', error.message || error);

    if (error.status === 401) {
      throw new Error('Invalid or missing OpenAI API key. Please check your server configuration.');
    }
    if (error.status === 429) {
      throw new Error('AI Coach rate limit reached. Please wait a moment and try again.');
    }
    if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
      throw new Error('Network connection to AI service timed out. Please try again.');
    }

    throw new Error(error.message || 'Failed to generate response from AI coach.');
  }
}

module.exports = {
  formatUserProfileContext,
  buildSystemPrompt,
  formatConversationHistory,
  generateCoachResponse
};
