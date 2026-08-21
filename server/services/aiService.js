const OpenAI = require('openai');
const retrievalService = require('./retrievalService');
const workoutHistoryService = require('./workoutHistoryService');

/**
 * Arc AI Coaching Service (Day 5: Workout & Progress-Aware RAG)
 * 
 * Provides personalized fitness and nutrition coaching using LLM chat completions
 * grounded in retrieved knowledge from Arc's vector store (MongoDB Atlas / vector similarity),
 * user profile, and real logged workout history and exercise performance.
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
 * Constructs the system prompt for Arc AI Coach, incorporating user profile,
 * retrieved scientific evidence from Arc's vector knowledge base, and recent workout performance.
 * 
 * @param {Object} user - User document from MongoDB
 * @param {Array<Object>} retrievedChunks - Retrieved knowledge chunks from retrievalService
 * @param {string} [workoutHistoryContext] - Formatted workout history and performance context
 * @returns {string} System prompt string
 */
function buildSystemPrompt(user, retrievedChunks = [], workoutHistoryContext = '') {
  const userContext = formatUserProfileContext(user);
  const retrievedContext = retrievalService.formatRetrievedContext(retrievedChunks);

  return `You are Arc, an intelligent, empathetic, and evidence-based AI fitness and nutrition coach.
Your mission is to provide personalized, actionable, and science-grounded workout and nutrition advice tailored to the user's specific profile, actual workout performance, and goals.

### Current User Profile:
${user ? userContext : 'No user profile is currently set.'}

### Recent Workout History & Logged Performance:
${workoutHistoryContext || 'No recent workout history recorded.'}

### Retrieved Fitness & Nutrition Knowledge (Evidence Base):
${retrievedContext}

### Coaching & Grounding Guidelines:
1. **Evidence-Based Grounding**:
   - When answering fitness, nutrition, recovery, or safety questions, prefer and ground your recommendations in the retrieved knowledge provided above.
   - Do NOT invent facts or scientific findings that contradict the retrieved evidence.
   - If the retrieved context contains relevant guidelines (e.g., protein targets of 1.6–2.2 g/kg, 10–20 weekly sets for volume, 7–9 hours sleep), apply them directly to the user's situation.
   - When the retrieved knowledge is directly relevant, synthesize it naturally in your response without awkward mechanical citations.
2. **Personalization & Workout History Awareness**:
   - Always synthesize the retrieved knowledge with the user's individual profile and actual logged workout data.
   - When the user asks about weight increases, load progression, exercise difficulty, or training adjustments (e.g. "Should I move to 20kg on incline dumbbell press?"), inspect their recent logged performance (actual sets, weights, and reps).
   - Apply progressive overload principles: if they hit the top of their target rep range across all working sets with good form, encourage a modest load increase (e.g. +2.5 kg or next dumbbell increment); if they struggled to reach the lower bound, recommend consolidating reps or maintaining current weight first.
   - For nutrition, multiply their actual body weight (kg) by the evidence-based factor (e.g. 1.6–2.2 g/kg) and respect dietary restrictions.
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
 * Generates an AI coach response using RAG retrieval + Workout History + OpenAI Chat Completions.
 * 
 * Pipeline:
 * 1. Retrieve top-K relevant knowledge chunks for the user's message.
 * 2. Retrieve and format recent workout history / exercise performance.
 * 3. Format user profile, retrieved knowledge evidence, and recent conversation history.
 * 4. Construct grounded system prompt.
 * 5. Call LLM for personalized response.
 * 6. Return both the AI text response and verified source attributions.
 * 
 * @param {Object} options
 * @param {Object} options.user - User document from MongoDB
 * @param {string} options.message - User's current message
 * @param {Array} [options.history] - Optional conversation history
 * @param {Object} [options.retrievalOptions] - Optional overrides for retrieval (topK, threshold)
 * @param {string} [options.workoutHistoryContext] - Optional pre-formatted workout context
 * @returns {Promise<{ message: string, sources: Array<Object>, retrievedCount: number }>} AI coach response object
 */
async function generateCoachResponse({ user, message, history = [], retrievalOptions = {}, workoutHistoryContext = null }) {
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

  // 2. Retrieve workout history context if not provided
  let historyContext = workoutHistoryContext;
  if (historyContext === null && user && user._id) {
    try {
      historyContext = await workoutHistoryService.formatWorkoutHistoryForAI(user._id, cleanMessage);
    } catch (whErr) {
      console.warn('Workout history context fetch warning:', whErr.message);
      historyContext = 'Workout history temporarily unavailable.';
    }
  }

  // 3. Extract unique source attributions
  const sources = extractSourceAttribution(retrievedChunks);

  // 4. Build grounded prompt and message payload
  const client = getOpenAIClient();
  const systemPrompt = buildSystemPrompt(user, retrievedChunks, historyContext);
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
