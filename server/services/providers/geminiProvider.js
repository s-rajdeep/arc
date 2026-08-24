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
 * Maps standard conversation history to Gemini parts format
 */
function mapHistoryToGemini(history = []) {
  if (!Array.isArray(history)) return [];
  return history
    .filter(msg => msg && msg.content && typeof msg.content === 'string')
    .map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content.trim() }]
    }));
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

  const modelName = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  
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

  const modelName = process.env.GEMINI_MODEL || 'gemini-2.0-flash';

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
