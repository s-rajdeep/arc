const geminiProvider = require('./geminiProvider');

/**
 * Unified LLM Provider Router
 * Abstracts AI generation from underlying vendor implementations.
 */

function getActiveProvider() {
  const provider = (process.env.LLM_PROVIDER || 'gemini').toLowerCase();
  switch (provider) {
    case 'gemini':
    default:
      return geminiProvider;
  }
}

async function generateChatCompletion(params) {
  const provider = getActiveProvider();
  return provider.generateChatCompletion(params);
}

async function generateStructuredJSON(params) {
  const provider = getActiveProvider();
  return provider.generateStructuredJSON(params);
}

function isConfigured() {
  const provider = getActiveProvider();
  return provider.isConfigured();
}

module.exports = {
  generateChatCompletion,
  generateStructuredJSON,
  isConfigured,
  getActiveProvider
};
