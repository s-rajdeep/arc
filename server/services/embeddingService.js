const embeddingProvider = require('./providers/embeddingProvider');

/**
 * Embedding Service
 * 
 * Generates vector embeddings for knowledge chunks and user queries using Google Gemini
 * (default: text-embedding-004, 768 dimensions).
 * 
 * Includes vector similarity computation (cosine similarity) and a deterministic vector generator
 * (768 dimensions) for offline environments and automated test suites.
 */

const DEFAULT_EMBEDDING_DIMENSIONS = 768;

/**
 * Common English stop words to filter out.
 */
const STOP_WORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and',
  'any', 'are', 'aren', 'as', 'at', 'be', 'because', 'been', 'before', 'being',
  'below', 'between', 'both', 'but', 'by', 'can', 'could', 'did', 'do', 'does',
  'doing', 'don', 'down', 'during', 'each', 'few', 'for', 'from', 'further',
  'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'him',
  'himself', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'itself',
  'just', 'me', 'more', 'most', 'my', 'myself', 'no', 'nor', 'not', 'now', 'of',
  'off', 'on', 'once', 'only', 'or', 'other', 'our', 'ours', 'ourselves', 'out',
  'over', 'own', 'same', 'should', 'so', 'some', 'such', 'than', 'that', 'the',
  'their', 'theirs', 'them', 'themselves', 'then', 'there', 'these', 'they',
  'this', 'those', 'through', 'to', 'too', 'under', 'until', 'up', 'very',
  'was', 'wasn', 'we', 'were', 'what', 'when', 'where', 'which', 'while', 'who',
  'whom', 'why', 'will', 'with', 'would', 'you', 'your', 'yours', 'yourself',
  'yourselves'
]);

/**
 * Morphological stemmer.
 */
function stemWord(word) {
  if (!word || word.length <= 3) return word;
  return word
    .replace(/(ing|tion|tions|ed|es|s|ly|ment|ments|ic|ies|ie|al|ity|ive|ize|ise)$/, '');
}

/**
 * Computes cosine similarity between two numeric vectors.
 * 
 * @param {Array<number>} vecA 
 * @param {Array<number>} vecB 
 * @returns {number} Cosine similarity score between -1 and 1
 */
function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecB.length === 0) {
    return 0;
  }

  const length = Math.min(vecA.length, vecB.length);
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

// 64-bit split FNV hash helper
function hash64(str) {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x27d4eb2d) >>> 0;
  }
  return [h1, h2];
}

/**
 * High-precision deterministic vector generator using multi-hash projection with 768 dimensions.
 * For offline testing & development environments.
 * 
 * @param {string} text 
 * @param {number} [dimensions=768] 
 * @returns {Array<number>}
 */
function generateDeterministicEmbedding(text, dimensions = DEFAULT_EMBEDDING_DIMENSIONS) {
  const vector = new Array(dimensions).fill(0);
  const clean = (text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
  const rawWords = clean.split(/\s+/).filter(Boolean);

  if (rawWords.length === 0) {
    return vector;
  }

  // Filter out stop words
  const meaningfulWords = rawWords.filter(w => !STOP_WORDS.has(w) && w.length > 1);

  if (meaningfulWords.length === 0) {
    return vector;
  }

  for (let i = 0; i < meaningfulWords.length; i++) {
    const word = meaningfulWords[i];
    const stemmed = stemWord(word);

    const [h1, h2] = hash64(stemmed);

    // Spread each token into 3 deterministic slots with signed weights
    const idx1 = h1 % dimensions;
    const idx2 = ((h1 >>> 8) ^ h2) % dimensions;
    const idx3 = ((h2 >>> 8) ^ h1) % dimensions;

    const sign1 = (h1 & 1) ? 1.0 : -1.0;
    const sign2 = (h2 & 1) ? 1.0 : -1.0;
    const sign3 = ((h1 ^ h2) & 1) ? 1.0 : -1.0;

    vector[idx1] += sign1 * 4.0;
    vector[idx2] += sign2 * 3.0;
    vector[idx3] += sign3 * 2.0;

    // Word bigram
    if (i < meaningfulWords.length - 1) {
      const nextStemmed = stemWord(meaningfulWords[i + 1]);
      const biStr = `${stemmed}_${nextStemmed}`;
      const [biH1, biH2] = hash64(biStr);
      const biIdx1 = biH1 % dimensions;
      const biIdx2 = biH2 % dimensions;
      vector[biIdx1] += ((biH1 & 1) ? 1.0 : -1.0) * 3.5;
      vector[biIdx2] += ((biH2 & 1) ? 1.0 : -1.0) * 2.5;
    }
  }

  // Normalize to unit vector
  let norm = 0;
  for (let i = 0; i < dimensions; i++) {
    norm += vector[i] * vector[i];
  }
  norm = Math.sqrt(norm);

  if (norm > 0) {
    for (let i = 0; i < dimensions; i++) {
      vector[i] = vector[i] / norm;
    }
  }

  return vector;
}

/**
 * Generates an embedding vector for a single text string.
 * Uses Gemini text-embedding-004 (768d) when GEMINI_API_KEY is present,
 * or the deterministic generator when offline.
 * 
 * @param {string} text 
 * @returns {Promise<Array<number>>} Vector embedding
 */
async function generateEmbedding(text) {
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    throw new Error('Text to embed cannot be empty.');
  }

  if (!embeddingProvider.isConfigured() || process.env.EMBEDDING_PROVIDER === 'local') {
    return generateDeterministicEmbedding(text, DEFAULT_EMBEDDING_DIMENSIONS);
  }

  try {
    const embedding = await embeddingProvider.generateEmbedding(text);
    if (!embedding || !Array.isArray(embedding)) {
      throw new Error('Received invalid embedding format from embedding provider.');
    }
    // If provider returns matching dimensions, return it; otherwise fallback to 768d to match indexed DB
    if (embedding.length === DEFAULT_EMBEDDING_DIMENSIONS) {
      return embedding;
    }
    return generateDeterministicEmbedding(text, DEFAULT_EMBEDDING_DIMENSIONS);
  } catch (error) {
    console.warn('Embedding Provider fallback note:', error.message || error);
    return generateDeterministicEmbedding(text, DEFAULT_EMBEDDING_DIMENSIONS);
  }
}

/**
 * Generates embeddings in batch for an array of text strings.
 * 
 * @param {Array<string>} texts 
 * @returns {Promise<Array<Array<number>>>} Array of vector embeddings
 */
async function generateBatchEmbeddings(texts) {
  if (!Array.isArray(texts) || texts.length === 0) {
    return [];
  }

  if (!embeddingProvider.isConfigured() || process.env.EMBEDDING_PROVIDER === 'local') {
    return texts.map(t => generateDeterministicEmbedding(t, DEFAULT_EMBEDDING_DIMENSIONS));
  }

  try {
    const embeddings = await embeddingProvider.generateBatchEmbeddings(texts);
    if (!embeddings || !Array.isArray(embeddings)) {
      throw new Error('Received invalid batch embedding format from embedding provider.');
    }
    if (embeddings.length > 0 && embeddings[0].length === DEFAULT_EMBEDDING_DIMENSIONS) {
      return embeddings;
    }
    return texts.map(t => generateDeterministicEmbedding(t, DEFAULT_EMBEDDING_DIMENSIONS));
  } catch (error) {
    console.warn('Batch Embedding Provider fallback note:', error.message || error);
    return texts.map(t => generateDeterministicEmbedding(t, DEFAULT_EMBEDDING_DIMENSIONS));
  }
}

module.exports = {
  generateEmbedding,
  generateBatchEmbeddings,
  generateDeterministicEmbedding,
  cosineSimilarity,
  stemWord,
  DEFAULT_EMBEDDING_DIMENSIONS
};
