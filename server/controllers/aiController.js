const mongoose = require('mongoose');
const User = require('../models/User');
const KnowledgeChunk = require('../models/KnowledgeChunk');
const aiService = require('../services/aiService');
const { findExerciseSubstitute } = require('../services/substitutionService');

/**
 * AI Controller
 */

// POST /api/ai/chat — Chat with Arc AI coach (with RAG retrieval, workout history, health constraints & sources)
exports.chat = async (req, res, next) => {
  try {
    const userId = req.body.userId || (req.user ? req.user._id.toString() : null);
    const { message, history } = req.body;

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

    if (!mongoose.Types.ObjectId.isValid(userId.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Invalid User ID format.'
      });
    }

    const user = await User.findById(userId.trim());
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User profile not found in database.'
      });
    }

    const aiResult = await aiService.generateCoachResponse({
      user,
      userId: user._id,
      message: message.trim(),
      history: Array.isArray(history) ? history : []
    });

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

// POST /api/ai/substitute — Dynamic in-session exercise substitution
exports.substitute = async (req, res, next) => {
  try {
    const { currentExerciseName, availableEquipment, userId } = req.body;
    let healthConstraints = null;
    let goal = 'Muscle Gain';

    const resolvedUserId = userId || (req.user ? req.user._id : null);
    if (resolvedUserId) {
      const user = await User.findById(resolvedUserId);
      if (user) {
        healthConstraints = user.healthConstraints;
        if (user.goal) goal = user.goal;
      }
    }

    const result = await findExerciseSubstitute({
      currentExerciseName,
      availableEquipment: availableEquipment || [],
      healthConstraints,
      userGoal: goal
    });

    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

// POST /api/ai/weekly-review — Generate weekly review synthesis
exports.getWeeklyReview = async (req, res, next) => {
  try {
    const userId = req.body.userId || (req.user ? req.user._id : null);
    if (!userId) {
      return res.status(400).json({ success: false, error: 'User ID is required to generate weekly review' });
    }

    const result = await aiService.generateWeeklyReview(userId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

// POST /api/ai/ask-data — Dedicated Ask About My Data endpoint
exports.askAboutMyData = async (req, res, next) => {
  try {
    const userId = req.body.userId || (req.user ? req.user._id : null);
    const { question } = req.body;

    if (!userId) {
      return res.status(400).json({ success: false, error: 'User ID is required' });
    }
    if (!question) {
      return res.status(400).json({ success: false, error: 'Question is required' });
    }

    const { getUserDataSnapshot } = require('../services/dataQueryService');
    const snapshot = await getUserDataSnapshot(userId);

    const user = await User.findById(userId);
    const totalWorkouts = snapshot ? (snapshot.totalWorkoutsAllTime || 0) : 0;
    
    let answer = totalWorkouts === 0
      ? "You haven't logged any workouts yet. Once you complete and log a session, I will track your progressive overload, total volume, and personal records here."
      : `Based on your stored data: You have completed ${totalWorkouts} workout session${totalWorkouts === 1 ? '' : 's'}${snapshot.workoutsLast7Days ? ` (${snapshot.workoutsLast7Days} in the last 7 days)` : ''}.`;
    
    let sources = [];

    try {
      const aiResult = await aiService.generateCoachResponse({
        user,
        userId,
        message: question,
        isDataQuery: true
      });
      if (aiResult && aiResult.message) {
        answer = aiResult.message;
        sources = aiResult.sources || [];
      }
    } catch (err) {
      console.warn('AI query response using structured data fallback:', err.message);
    }

    res.status(200).json({
      success: true,
      answer,
      snapshot,
      sources
    });
  } catch (err) {
    next(err);
  }
};


// GET /api/ai/status — Health/status of AI service and RAG vector store
exports.getStatus = async (req, res) => {
  const llmProvider = require('../services/providers/llmProvider');
  const isConfigured = llmProvider.isConfigured();
  let chunkCount = 0;

  try {
    chunkCount = await KnowledgeChunk.countDocuments();
  } catch (e) {
    chunkCount = 0;
  }

  res.json({
    status: 'online',
    success: true,
    service: 'Arc AI Coach',
    provider: process.env.LLM_PROVIDER || 'gemini',
    model: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    ragEnabled: true,
    knowledgeChunks: chunkCount,
    knowledgeChunksIndexed: chunkCount,
    isConfigured,
    geminiConfigured: isConfigured
  });
};


