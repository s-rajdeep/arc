const mongoose = require('mongoose');
const User = require('../models/User');
const WeightEntry = require('../models/WeightEntry');
const workoutHistoryService = require('../services/workoutHistoryService');
const { getUserPRs } = require('../services/prService');

/**
 * Progress Controller
 */

// GET /api/progress/:userId — Get aggregated progress dashboard data + PRs
exports.getProgress = async (req, res, next) => {
  try {
    const userId = req.params.userId || req.query.userId;

    if (!userId || !mongoose.Types.ObjectId.isValid(userId.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Valid User ID is required.'
      });
    }

    const progress = await workoutHistoryService.getProgressSummary(userId.trim());
    const prs = await getUserPRs(userId.trim());

    return res.status(200).json({
      success: true,
      progress: {
        ...progress,
        personalRecords: prs
      }
    });
  } catch (error) {
    console.error('Error fetching progress data:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to retrieve progress data.'
    });
  }
};

// GET /api/progress/prs/:userId — Get user PR records
exports.getPRs = async (req, res, next) => {
  try {
    const userId = req.params.userId || req.query.userId;

    if (!userId || !mongoose.Types.ObjectId.isValid(userId.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Valid User ID is required.'
      });
    }

    const prs = await getUserPRs(userId.trim());

    return res.status(200).json({
      success: true,
      count: prs.length,
      prs
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/progress/weight — Log new body weight entry
exports.logWeight = async (req, res, next) => {
  try {
    const { userId, weight, date, notes } = req.body;

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        error: 'Valid User ID is required.'
      });
    }

    const numWeight = Number(weight);
    if (isNaN(numWeight) || numWeight < 20 || numWeight > 500) {
      return res.status(400).json({
        success: false,
        error: 'Weight must be a valid number between 20 kg and 500 kg.'
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User profile not found.'
      });
    }

    // 1. Create historical WeightEntry
    const weightEntry = await WeightEntry.create({
      userId: user._id,
      weight: numWeight,
      date: date ? new Date(date) : new Date(),
      notes: notes ? String(notes).trim() : ''
    });

    // 2. Keep the current weight on the User profile up to date
    user.weight = numWeight;
    await user.save();

    return res.status(201).json({
      success: true,
      message: 'Body weight logged successfully.',
      weightEntry,
      currentWeight: numWeight
    });
  } catch (error) {
    console.error('Error logging weight entry:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to log weight entry.'
    });
  }
};

// GET /api/progress/weight/:userId — Get weight history
exports.getWeightHistory = async (req, res, next) => {
  try {
    const userId = req.params.userId || req.query.userId;

    if (!userId || !mongoose.Types.ObjectId.isValid(userId.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Valid User ID is required.'
      });
    }

    const history = await workoutHistoryService.getWeightHistory(userId.trim(), 50);

    return res.status(200).json({
      success: true,
      count: history.length,
      history
    });
  } catch (error) {
    console.error('Error fetching weight history:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to retrieve weight history.'
    });
  }
};

