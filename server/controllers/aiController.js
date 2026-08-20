const mongoose = require('mongoose');
const User = require('../models/User');
const KnowledgeChunk = require('../models/KnowledgeChunk');
const aiService = require('../services/aiService');

/**
 * AI Controller (Day 4: RAG-Integrated)
 * 
 * Handles incoming chat requests from the frontend, verifies user identity against MongoDB,
 * performs knowledge retrieval, and delegates personalized coaching response generation to the AI service.
 */

// POST /api/ai/chat — Chat with Arc AI coach (with RAG retrieval & source attribution)
exports.chat = async (req, res, next) => {
  try {
    const { userId, message, history } = req.body;

    // 1. Validate request payload
    if (!userId || typeof userId !== 'string' || userId.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'User ID is required.'
      });
    }

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Message is required and cannot be empty.'
      });
    }

    // 2. Validate MongoDB ObjectId format
    if (!mongoose.Types.ObjectId.isValid(userId.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Invalid User ID format.'
      });
    }

    // 3. Retrieve user profile from MongoDB
    const user = await User.findById(userId.trim());
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User profile not found in database.'
      });
    }

    // 4. Generate AI coach response with personalized profile + RAG retrieved context
    const aiResult = await aiService.generateCoachResponse({
      user,
      message: message.trim(),
      history: Array.isArray(history) ? history : []
    });

    // 5. Return successful response with message and sources
    return res.status(200).json({
      success: true,
      message: typeof aiResult === 'object' ? aiResult.message : aiResult,
      sources: (typeof aiResult === 'object' && Array.isArray(aiResult.sources)) ? aiResult.sources : []
    });
  } catch (error) {
    console.error('Error in AI chat controller:', error.message);
    return res.status(500).json({
      success: false,
      error: error.message || 'Unable to reach Arc AI Coach right now. Please try again.'
    });
  }
};

// GET /api/ai/status — Health/status of AI service and RAG vector store
exports.getStatus = async (req, res) => {
  const isConfigured = !!process.env.OPENAI_API_KEY;
  let chunkCount = 0;

  try {
    chunkCount = await KnowledgeChunk.countDocuments();
  } catch (e) {
    chunkCount = 0;
  }

  res.json({
    status: 'online',
    service: 'Arc AI Coach',
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    ragEnabled: true,
    knowledgeChunks: chunkCount,
    isConfigured
  });
};
