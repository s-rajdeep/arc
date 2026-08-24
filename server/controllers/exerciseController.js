const Exercise = require('../models/Exercise');
const WorkoutSession = require('../models/WorkoutSession');
const fs = require('fs');
const path = require('path');

/**
 * Seed exercise database from exercises.json — idempotent (upserts by name)
 */
exports.seedExercisesIfEmpty = async () => {
  try {
    const filePath = path.join(__dirname, '../data/exercises.json');
    if (!fs.existsSync(filePath)) return;

    const rawData = fs.readFileSync(filePath, 'utf-8');
    const exercises = JSON.parse(rawData);

    const bulkOps = exercises.map(ex => ({
      updateOne: {
        filter: { name: ex.name },
        update: { $set: ex },
        upsert: true
      }
    }));

    const result = await Exercise.bulkWrite(bulkOps);
    if (result.upsertedCount > 0 || result.modifiedCount > 0) {
      console.log(`✅ Synced ${exercises.length} exercises into catalog (${result.upsertedCount} new, ${result.modifiedCount} updated).`);
    }
  } catch (err) {
    console.error('Error seeding exercises:', err);
  }
};

/**
 * @desc    Get all exercises with optional search and filters
 * @route   GET /api/exercises
 * @access  Public
 */
exports.getExercises = async (req, res, next) => {
  try {
    const { search, category, equipment, movementPattern, difficulty } = req.query;
    const query = { isActive: true };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { primaryMuscles: { $regex: search, $options: 'i' } },
        { instructions: { $regex: search, $options: 'i' } }
      ];
    }

    if (category) {
      query.category = category;
    }

    if (equipment) {
      query.equipment = equipment;
    }

    if (movementPattern) {
      query.movementPattern = movementPattern;
    }

    if (difficulty) {
      query.difficulty = difficulty;
    }

    const exercises = await Exercise.find(query).sort({ category: 1, name: 1 });

    res.status(200).json({
      success: true,
      count: exercises.length,
      exercises
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Get single exercise by ID or Name
 * @route   GET /api/exercises/:id
 * @access  Public
 */
exports.getExerciseById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let exercise;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      exercise = await Exercise.findById(id);
    } else {
      exercise = await Exercise.findOne({ name: new RegExp(`^${id}$`, 'i') });
    }

    if (!exercise) {
      return res.status(404).json({ success: false, message: 'Exercise not found in catalog' });
    }

    res.status(200).json({
      success: true,
      exercise
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Get historical performance logs for a specific exercise for a user
 * @route   GET /api/exercises/:id/history
 * @access  Public (or Protected)
 */
exports.getExerciseHistory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.query.userId || (req.user ? req.user._id : null);

    if (!userId) {
      return res.status(400).json({ success: false, message: 'User ID is required to fetch exercise history' });
    }

    // Resolve exercise name
    let exerciseName = id;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      const exDoc = await Exercise.findById(id);
      if (exDoc) exerciseName = exDoc.name;
    }

    // Find all workout sessions containing this exercise
    const sessions = await WorkoutSession.find({
      userId,
      'exercises.exerciseName': new RegExp(`^${exerciseName}$`, 'i')
    }).sort({ date: -1 }).limit(30);

    const history = [];
    let heaviestWeight = 0;
    let bestRepsAtWeight = 0;
    let bestEstimated1RM = 0;
    let totalSetsLogged = 0;
    let totalVolumeLogged = 0;

    for (const session of sessions) {
      const matchEx = session.exercises.find(e => 
        e.exerciseName.toLowerCase() === exerciseName.toLowerCase()
      );

      if (matchEx && matchEx.sets) {
        const completedSets = matchEx.sets.filter(s => s.completed !== false && s.weight > 0 && s.reps > 0);
        
        if (completedSets.length > 0) {
          history.push({
            sessionId: session._id,
            workoutDayName: session.workoutDayName,
            date: session.date,
            sets: completedSets,
            notes: matchEx.notes
          });

          for (const set of completedSets) {
            totalSetsLogged++;
            const setVol = set.weight * set.reps;
            totalVolumeLogged += setVol;

            if (set.weight > heaviestWeight) {
              heaviestWeight = set.weight;
              bestRepsAtWeight = set.reps;
            } else if (set.weight === heaviestWeight && set.reps > bestRepsAtWeight) {
              bestRepsAtWeight = set.reps;
            }

            // Epley 1RM formula: Weight * (1 + Reps / 30)
            const e1rm = Math.round(set.weight * (1 + set.reps / 30) * 10) / 10;
            if (e1rm > bestEstimated1RM) {
              bestEstimated1RM = e1rm;
            }
          }
        }
      }
    }

    res.status(200).json({
      success: true,
      exerciseName,
      stats: {
        totalSessions: history.length,
        totalSets: totalSetsLogged,
        totalVolumeKg: Math.round(totalVolumeLogged),
        heaviestWeightKg: heaviestWeight,
        bestRepsAtHeaviest: bestRepsAtWeight,
        bestEstimated1RMKg: bestEstimated1RM
      },
      history
    });
  } catch (err) {
    next(err);
  }
};
