const geminiProvider = require('./geminiProvider');

/**
 * Unified Embedding Provider Router
 * Abstracts vector generation from underlying vendor implementations.
 */

function getActiveProvider() {
  const provider = (process.env.EMBEDDING_PROVIDER || 'gemini').toLowerCase();
  switch (provider) {
    case 'gemini':
    default:
      return geminiProvider;
  }
}

async function generateEmbedding(text) {
  const provider = getActiveProvider();
  return provider.generateEmbedding(text);
}

async function generateBatchEmbeddings(texts) {
  const provider = getActiveProvider();
  return provider.generateBatchEmbeddings(texts);
}

function isConfigured() {
  const provider = getActiveProvider();
  return provider.isConfigured();
}

module.exports = {
  generateEmbedding,
  generateBatchEmbeddings,
  isConfigured,
  getActiveProvider
};
