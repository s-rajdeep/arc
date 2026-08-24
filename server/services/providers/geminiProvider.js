const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Google Gemini AI & Embedding Provider
 * 
 * Provides unified, free-tier access for:
 * 1. AI Coaching & Conversational chat (gemini-2.0-flash / gemini-1.5-flash)
 * 2. Structured JSON generation for workout programming
 * 3. Text & Batch embeddings (text-embedding-004, 768 dimensions)
 */

let genAIClient = null;

function getApiKey() {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || null;
  if (!key) return null;
  const trimmed = key.trim();
  if (
    trimmed === '' ||
    trimmed === 'YOUR_KEY_HERE' ||
    trimmed === 'your_gemini_api_key_here' ||
    trimmed.startsWith('YOUR_') ||
    trimmed === 'undefined' ||
    trimmed === 'null'
  ) {
    return null;
  }
  return trimmed;
}

function getGeminiClient() {
  const apiKey = getApiKey();
  if (!apiKey) {
    return null;
  }
  if (!genAIClient || genAIClient.apiKey !== apiKey) {
    genAIClient = new GoogleGenerativeAI(apiKey);
  }
  return genAIClient;
}

function isConfigured() {
  return !!getApiKey();
}

/**
 * Maps standard conversation history to Gemini parts format.
 * Guarantees that:
 * 1. History strictly begins with a 'user' turn (stripping any leading 'model' messages).
 * 2. Consecutive turns of the same role are merged so roles alternate (user, model, user, model).
 * 3. History passed to startChat ends with 'model' (since chat.sendMessage supplies the next 'user' message).
 */
function mapHistoryToGemini(history = []) {
  if (!Array.isArray(history) || history.length === 0) return [];

  // Step 1: Normalize into flat array of { role: 'user' | 'model', text: string }
  const normalized = [];
  for (const item of history) {
    if (!item) continue;
    const role = (item.role === 'assistant' || item.role === 'model') ? 'model' : 'user';
    let text = '';
    if (typeof item.content === 'string') {
      text = item.content.trim();
    } else if (typeof item.text === 'string') {
      text = item.text.trim();
    } else if (Array.isArray(item.parts)) {
      text = item.parts
        .map(p => (typeof p === 'string' ? p : (p && p.text ? p.text : '')))
        .join(' ')
        .trim();
    }
    if (text) {
      normalized.push({ role, text });
    }
  }

  // Step 2: Gemini history MUST start with role 'user'. Drop any leading 'model' messages.
  while (normalized.length > 0 && normalized[0].role !== 'user') {
    normalized.shift();
  }

  if (normalized.length === 0) return [];

  // Step 3: Strictly alternate roles. If consecutive messages have the same role, combine them.
  const alternating = [];
  for (const msg of normalized) {
    if (alternating.length === 0) {
      alternating.push({ role: msg.role, parts: [{ text: msg.text }] });
    } else {
      const prev = alternating[alternating.length - 1];
      if (prev.role === msg.role) {
        prev.parts[0].text += '\n\n' + msg.text;
      } else {
        alternating.push({ role: msg.role, parts: [{ text: msg.text }] });
      }
    }
  }

  // Step 4: For chat.sendMessage(newMessage), the history MUST end with role 'model'
  // so that the new message sent via sendMessage is the next 'user' turn.
  // If the last item is 'user', remove it to preserve valid alternation with sendMessage.
  while (alternating.length > 0 && alternating[alternating.length - 1].role === 'user') {
    alternating.pop();
  }

  return alternating;
}

/**
 * Cleans markdown code blocks from a JSON response string
 */
function extractJSONString(text) {
  if (!text || typeof text !== 'string') return '';
  let cleaned = text.trim();
  // Remove markdown code fences if model enclosed JSON in ```json ... ```
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  }
  return cleaned.trim();
}

/**
 * Generates natural language AI coach response
 */
async function generateChatCompletion({ systemPrompt, message, history = [], temperature = 0.7, maxTokens = 900 }) {
  const client = getGeminiClient();
  if (!client) {
    throw new Error('GEMINI_API_KEY is not configured or is a placeholder in server environment variables.');
  }

  const modelName = process.env.GEMINI_MODEL || 'gemini-3.6-flash';
  
  try {
    const model = client.getGenerativeModel({
      model: modelName,
      systemInstruction: systemPrompt || 'You are Arc, an evidence-based AI fitness and nutrition coach.',
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens,
      }
    });

    const formattedHistory = mapHistoryToGemini(history);
    const chat = model.startChat({
      history: formattedHistory
    });

    const result = await chat.sendMessage(message);
    const response = await result.response;
    const text = response.text();

    if (!text) {
      throw new Error('No content returned from Gemini model.');
    }

    return text.trim();
  } catch (error) {
    console.error('Gemini generateChatCompletion error:', error.message || error);
    throw error;
  }
}

/**
 * Generates strict JSON response using Gemini JSON Mode
 */
async function generateStructuredJSON({ systemPrompt, prompt, temperature = 0.4, maxTokens = 4096 }) {
  const client = getGeminiClient();
  if (!client) {
    throw new Error('GEMINI_API_KEY is not configured or is a placeholder in server environment variables.');
  }

  const modelName = process.env.GEMINI_MODEL || 'gemini-3.6-flash';

  try {
    const model = client.getGenerativeModel({
      model: modelName,
      systemInstruction: systemPrompt || 'You are Arc, a precision strength and conditioning programming AI. You output strict JSON only.',
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens,
        responseMimeType: 'application/json'
      }
    });

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    if (!text) {
      throw new Error('No JSON output returned from Gemini.');
    }

    const cleanJson = extractJSONString(text);
    return JSON.parse(cleanJson);
  } catch (error) {
    console.error('Gemini generateStructuredJSON error:', error.message || error);
    throw error;
  }
}

/**
 * Generates 768-dimensional embedding for a single text using text-embedding-004
 */
async function generateEmbedding(text) {
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    throw new Error('Text to embed cannot be empty.');
  }

  const client = getGeminiClient();
  if (!client) {
    return null;
  }

  const modelName = process.env.GEMINI_EMBEDDING_MODEL || 'text-embedding-004';
  const model = client.getGenerativeModel({ model: modelName });

  const result = await model.embedContent(text.trim());
  const embedding = result.embedding?.values;

  if (!embedding || !Array.isArray(embedding)) {
    throw new Error('Received invalid embedding format from Gemini API.');
  }

  return embedding;
}

/**
 * Generates embeddings in batch for an array of text strings
 */
async function generateBatchEmbeddings(texts) {
  if (!Array.isArray(texts) || texts.length === 0) {
    return [];
  }

  const client = getGeminiClient();
  if (!client) {
    return null;
  }

  const modelName = process.env.GEMINI_EMBEDDING_MODEL || 'text-embedding-004';
  const model = client.getGenerativeModel({ model: modelName });

  const requests = texts.map(t => ({
    content: { parts: [{ text: (t || '').trim() }] }
  }));

  const result = await model.batchEmbedContents({
    requests
  });

  if (!result.embeddings || !Array.isArray(result.embeddings)) {
    throw new Error('Received invalid batch embeddings response from Gemini API.');
  }

  return result.embeddings.map(e => e.values);
}

module.exports = {
  isConfigured,
  getApiKey,
  generateChatCompletion,
  generateStructuredJSON,
  generateEmbedding,
  generateBatchEmbeddings
};
