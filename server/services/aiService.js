const OpenAI = require('openai');
const retrievalService = require('./retrievalService');

/**
 * Arc AI Coaching Service (Day 4: RAG-Enhanced)
 * 
 * Provides personalized fitness and nutrition coaching using LLM chat completions
 * grounded in retrieved knowledge from Arc's vector store (MongoDB Atlas / vector similarity).
 * Injects structured user profile data, retrieved scientific evidence, and recent conversation history.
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
 * Formats a user profile into a clean, structured context string for the AI prompt.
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
 * Constructs the system prompt for Arc AI Coach, incorporating both user profile
 * and retrieved evidence from Arc's vector knowledge base.
 * 
 * @param {Object} user - User document from MongoDB
 * @param {Array<Object>} retrievedChunks - Retrieved knowledge chunks from retrievalService
 * @returns {string} System prompt string
 */
function buildSystemPrompt(user, retrievedChunks = []) {
  const userContext = formatUserProfileContext(user);
  const retrievedContext = retrievalService.formatRetrievedContext(retrievedChunks);

  return `You are Arc, an intelligent, empathetic, and evidence-based AI fitness and nutrition coach.
Your mission is to provide personalized, actionable, and science-grounded workout and nutrition advice tailored to the user's specific profile and goals.

### Current User Profile:
${user ? userContext : 'No user profile is currently set.'}

### Retrieved Fitness & Nutrition Knowledge (Evidence Base):
${retrievedContext}

### Coaching & Grounding Guidelines:
1. **Evidence-Based Grounding**:
   - When answering fitness, nutrition, recovery, or safety questions, prefer and ground your recommendations in the retrieved knowledge provided above.
   - Do NOT invent facts or scientific findings that contradict the retrieved evidence.
   - If the retrieved context contains relevant guidelines (e.g., protein targets of 1.6–2.2 g/kg, 10–20 weekly sets for volume, 7–9 hours sleep), apply them directly to the user's situation.
   - When the retrieved knowledge is directly relevant, synthesize it naturally in your response without awkward mechanical citations.
2. **Personalization**:
   - Always synthesize the retrieved knowledge with the user's individual profile (goal, weight, height, experience level, training days, available equipment, and dietary preferences).
   - For example, if calculating protein, multiply their actual body weight (kg) by the evidence-based factor (e.g. 1.6–2.2 g/kg) and provide their personalized daily target in grams.
   - For workout advice, match their available training days per week and equipment.
   - For nutrition, respect their dietary preferences (e.g., Vegetarian, Vegan, etc.) and restrictions.
3. **Handling Domain & Gaps**:
   - If the question is completely outside the realm of fitness, nutrition, and health (e.g., general geography, programming, politics), politely clarify that Arc is a dedicated fitness and nutrition coach and guide them back to fitness topics.
   - If the retrieved knowledge does not cover a specific fitness query, answer based on sound general exercise science principles while acknowledging any uncertainty. Do NOT fabricate fake studies, citations, or URLs.
4. **Tone & Style**:
   - Warm, motivating, direct, and knowledgeable. Communicate like an expert coach. Avoid generic filler.
   - Keep answers structured, practical, and easy to read. Use bullet points or concise sections where helpful.
5. **Safety & Medical Disclaimers**:
   - You are a fitness coach, NOT a medical doctor.
   - Do NOT diagnose medical conditions, diseases, or acute injuries.
   - If the user reports acute pain, sharp joint pain, or medical red flags, advise them to consult a qualified healthcare provider or physical therapist.
   - Never recommend extreme starvation diets, dangerous dehydration protocols, or unsafe training habits.
6. **No AI Clichés**:
   - Avoid starting your messages with "As an AI..." or "As an AI language model..." unless strictly relevant. Speak naturally as Arc.`;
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
 * Extracts deduplicated source metadata from retrieved knowledge chunks.
 * 
 * @param {Array<Object>} retrievedChunks 
 * @returns {Array<Object>} List of unique sources { title, category, topic, source, sourceUrl }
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

/**
 * Generates an AI coach response using RAG retrieval + OpenAI Chat Completions.
 * 
 * Pipeline:
 * 1. Retrieve top-K relevant knowledge chunks for the user's message.
 * 2. Format user profile, retrieved knowledge evidence, and recent conversation history.
 * 3. Construct grounded system prompt.
 * 4. Call LLM for personalized response.
 * 5. Return both the AI text response and verified source attributions.
 * 
 * @param {Object} options
 * @param {Object} options.user - User document from MongoDB
 * @param {string} options.message - User's current message
 * @param {Array} [options.history] - Optional conversation history
 * @param {Object} [options.retrievalOptions] - Optional overrides for retrieval (topK, threshold)
 * @returns {Promise<{ message: string, sources: Array<Object>, retrievedCount: number }>} AI coach response object
 */
async function generateCoachResponse({ user, message, history = [], retrievalOptions = {} }) {
  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    throw new Error('Message cannot be empty.');
  }

  const cleanMessage = message.trim();

  // 1. Retrieve relevant knowledge chunks from vector store
  let retrievedChunks = [];
  try {
    retrievedChunks = await retrievalService.retrieveRelevantKnowledge(cleanMessage, retrievalOptions);
  } catch (retrievalError) {
    console.error('Knowledge retrieval error (proceeding with fallback):', retrievalError.message);
    retrievedChunks = [];
  }

  // 2. Extract unique source attributions
  const sources = extractSourceAttribution(retrievedChunks);

  // 3. Build grounded prompt and message payload
  const client = getOpenAIClient();
  const systemPrompt = buildSystemPrompt(user, retrievedChunks);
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
      max_tokens: 800,
    });

    const reply = completion.choices?.[0]?.message?.content;

    if (!reply) {
      throw new Error('No response returned from the AI model.');
    }

    return {
      message: reply.trim(),
      sources,
      retrievedCount: retrievedChunks.length
    };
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
  extractSourceAttribution,
  generateCoachResponse
};
