const mongoose = require('mongoose');
const WorkoutProgram = require('../models/WorkoutProgram');
const User = require('../models/User');
const workoutGenerationService = require('../services/workoutGenerationService');

/**
 * Workout Controller
 * 
 * Manages AI-powered workout program generation, retrieval, and updates.
 */

// POST /api/workouts/generate — Generate structured AI workout program
exports.generateWorkout = async (req, res, next) => {
  try {
    const { userId } = req.body;

    if (!userId || typeof userId !== 'string' || userId.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'User ID is required to generate a workout program.'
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

    const program = await workoutGenerationService.generateWorkoutProgram(user._id);

    return res.status(201).json({
      success: true,
      message: 'Workout program generated successfully.',
      program
    });
  } catch (error) {
    console.error('Error generating workout program:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to generate workout program.'
    });
  }
};

// GET /api/workouts/current — Retrieve active workout program for user
exports.getCurrentWorkout = async (req, res, next) => {
  try {
    const userId = req.query.userId || req.params.userId;

    if (!userId || !mongoose.Types.ObjectId.isValid(userId.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Valid User ID query parameter is required (e.g. /api/workouts/current?userId=...).'
      });
    }

    const User = require('../models/User');
    let program = await WorkoutProgram.findOne({
      userId: userId.trim(),
      isActive: true
    }).sort({ updatedAt: -1, createdAt: -1 });

    // Self-healing synchronization: if no active WorkoutProgram but user has activeRoutineId, sync from Routine
    if (!program) {
      const user = await User.findById(userId.trim());
      if (user && user.activeRoutineId) {
        const Routine = require('../models/Routine');
        const activeRoutine = await Routine.findById(user.activeRoutineId);
        if (activeRoutine) {
          const programDays = (activeRoutine.days || []).map(d => ({
            dayNumber: d.dayNumber,
            name: d.name,
            targetMuscleGroups: d.targetMuscleGroups || [],
            exercises: (d.exercises || [])
              .filter(e => e.exerciseName || e.name)
              .map(e => ({
                name: e.exerciseName || e.name,
                sets: e.sets || 3,
                targetReps: e.targetReps || '8-12',
                restSeconds: e.restSeconds || 90,
                notes: e.notes || ''
              }))
          }));

          program = await WorkoutProgram.create({
            userId: user._id,
            name: activeRoutine.name,
            goal: 'Routine Active',
            daysPerWeek: activeRoutine.daysPerWeek,
            source: activeRoutine.isTemplate ? 'Template' : 'Manual',
            routineId: activeRoutine._id,
            isActive: true,
            days: programDays
          });
        }
      }
    }

    if (!program) {
      return res.status(200).json({
        success: true,
        program: null,
        message: 'No active workout program found for this user.'
      });
    }

    return res.status(200).json({
      success: true,
      program
    });
  } catch (error) {
    console.error('Error fetching current workout program:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to retrieve current workout program.'
    });
  }
};

// GET /api/workouts/:id — Retrieve specific workout program by ID
exports.getWorkoutById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid Workout Program ID format.'
      });
    }

    const program = await WorkoutProgram.findById(id);
    if (!program) {
      return res.status(404).json({
        success: false,
        error: 'Workout program not found.'
      });
    }

    return res.status(200).json({
      success: true,
      program
    });
  } catch (error) {
    console.error('Error fetching workout program by ID:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to retrieve workout program.'
    });
  }
};

// GET /api/workouts — Retrieve all programs for a user
exports.getWorkouts = async (req, res, next) => {
  try {
    const { userId } = req.query;

    const filter = {};
    if (userId) {
      if (!mongoose.Types.ObjectId.isValid(userId.trim())) {
        return res.status(400).json({
          success: false,
          error: 'Invalid User ID format.'
        });
      }
      filter.userId = userId.trim();
    }

    const programs = await WorkoutProgram.find(filter).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: programs.length,
      programs
    });
  } catch (error) {
    console.error('Error fetching workout programs:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to retrieve workout programs.'
    });
  }
};

// POST /api/workouts — Save or create custom workout program
exports.createWorkout = async (req, res, next) => {
  try {
    const { userId, name, goal, daysPerWeek, days, experience, equipment } = req.body;

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        error: 'Valid User ID is required.'
      });
    }

    const validatedData = workoutGenerationService.validateWorkoutProgramData({
      name,
      goal,
      daysPerWeek,
      days
    });

    // Mark previous active programs as inactive
    await WorkoutProgram.updateMany({ userId, isActive: true }, { isActive: false });

    const program = await WorkoutProgram.create({
      userId,
      name: validatedData.name,
      goal: validatedData.goal,
      daysPerWeek: validatedData.daysPerWeek,
      experience: experience || 'Beginner',
      equipment: equipment || [],
      source: 'Manual',
      days: validatedData.days,
      isActive: true
    });

    return res.status(201).json({
      success: true,
      program
    });
  } catch (error) {
    console.error('Error creating custom workout program:', error);
    return res.status(400).json({
      success: false,
      error: error.message || 'Failed to create workout program.'
    });
  }
};
