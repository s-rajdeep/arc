const mongoose = require('mongoose');
const WorkoutSession = require('../models/WorkoutSession');
const User = require('../models/User');
const workoutHistoryService = require('../services/workoutHistoryService');

/**
 * Workout Session Controller
 * 
 * Handles logging and retrieving actual completed workout sessions and exercise performance data.
 */

// POST /api/workout-sessions — Log a completed workout session
exports.createSession = async (req, res, next) => {
  try {
    const { userId, workoutProgramId, workoutDayName, date, durationMinutes, exercises, notes } = req.body;

    // 1. Validate User ID
    if (!userId || typeof userId !== 'string' || userId.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'User ID is required.'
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

    // 2. Validate Session Day Name
    if (!workoutDayName || typeof workoutDayName !== 'string' || workoutDayName.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Workout day name is required (e.g. "Push Day", "Day 1 - Upper").'
      });
    }

    // 3. Validate Exercises
    if (!Array.isArray(exercises) || exercises.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Workout session must contain at least 1 completed exercise.'
      });
    }

    const validatedExercises = [];
    for (let i = 0; i < exercises.length; i++) {
      const ex = exercises[i];
      if (!ex || typeof ex !== 'object' || !ex.exerciseName || ex.exerciseName.trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: `Exercise at position ${i + 1} must have a valid name.`
        });
      }

      if (!Array.isArray(ex.sets) || ex.sets.length === 0) {
        return res.status(400).json({
          success: false,
          error: `Exercise "${ex.exerciseName}" must have at least 1 logged set.`
        });
      }

      const validatedSets = [];
      for (let s = 0; s < ex.sets.length; s++) {
        const set = ex.sets[s];
        const weight = Number(set.weight);
        const reps = Number(set.reps);

        if (isNaN(weight) || weight < 0) {
          return res.status(400).json({
            success: false,
            error: `Invalid weight for set ${s + 1} of "${ex.exerciseName}". Weight cannot be negative.`
          });
        }

        if (isNaN(reps) || reps < 0) {
          return res.status(400).json({
            success: false,
            error: `Invalid reps for set ${s + 1} of "${ex.exerciseName}". Reps cannot be negative.`
          });
        }

        validatedSets.push({
          setNumber: set.setNumber || (s + 1),
          weight,
          reps: Math.round(reps),
          completed: set.completed !== false
        });
      }

      validatedExercises.push({
        exerciseName: ex.exerciseName.trim(),
        sets: validatedSets,
        notes: ex.notes ? String(ex.notes).trim() : ''
      });
    }

    // 4. Save Session to MongoDB
    const session = await WorkoutSession.create({
      userId: user._id,
      workoutProgramId: (workoutProgramId && mongoose.Types.ObjectId.isValid(workoutProgramId)) ? workoutProgramId : null,
      workoutDayName: workoutDayName.trim(),
      date: date ? new Date(date) : new Date(),
      durationMinutes: Number(durationMinutes) >= 0 ? Number(durationMinutes) : 45,
      exercises: validatedExercises,
      notes: notes ? String(notes).trim() : ''
    });

    // 5. Process PR engine to record or update Personal Records
    let newPRs = [];
    try {
      const { processSessionPRs } = require('../services/prService');
      newPRs = await processSessionPRs(user._id, session._id, validatedExercises);
    } catch (prErr) {
      console.warn('PR processing warning:', prErr.message);
    }

    return res.status(201).json({
      success: true,
      message: 'Workout session logged successfully.',
      session,
      newPRs
    });
  } catch (error) {
    console.error('Error logging workout session:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to log workout session.'
    });
  }
};

// GET /api/workout-sessions — List workout sessions for a user
exports.getSessions = async (req, res, next) => {
  try {
    const { userId, limit } = req.query;

    if (!userId || !mongoose.Types.ObjectId.isValid(userId.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Valid User ID query parameter is required (e.g. /api/workout-sessions?userId=...).'
      });
    }

    const maxLimit = Math.min(Number(limit) || 20, 50);
    const sessions = await WorkoutSession.find({ userId: userId.trim() })
      .sort({ date: -1, createdAt: -1 })
      .limit(maxLimit);

    return res.status(200).json({
      success: true,
      count: sessions.length,
      sessions
    });
  } catch (error) {
    console.error('Error fetching workout sessions:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to retrieve workout sessions.'
    });
  }
};

// GET /api/workout-sessions/:id — Retrieve single session
exports.getSessionById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid Workout Session ID format.'
      });
    }

    const session = await WorkoutSession.findById(id);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Workout session not found.'
      });
    }

    return res.status(200).json({
      success: true,
      session
    });
  } catch (error) {
    console.error('Error fetching workout session by ID:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to retrieve workout session.'
    });
  }
};

// GET /api/workout-sessions/exercise-history — Exercise performance history across sessions
exports.getExerciseHistory = async (req, res, next) => {
  try {
    const { userId, exercise } = req.query;

    if (!userId || !mongoose.Types.ObjectId.isValid(userId.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Valid User ID is required.'
      });
    }

    if (!exercise || typeof exercise !== 'string' || exercise.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Exercise name query parameter is required.'
      });
    }

    const history = await workoutHistoryService.getExercisePerformanceHistory(userId.trim(), exercise.trim(), 10);

    return res.status(200).json({
      success: true,
      exercise: exercise.trim(),
      history
    });
  } catch (error) {
    console.error('Error fetching exercise history:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to retrieve exercise performance history.'
    });
  }
};
