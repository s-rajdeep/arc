const mongoose = require('mongoose');
const WorkoutSession = require('../models/WorkoutSession');
const WeightEntry = require('../models/WeightEntry');
const WorkoutProgram = require('../models/WorkoutProgram');
const User = require('../models/User');

/**
 * Workout History & Progress Service
 * 
 * Manages retrieval, aggregation, and AI context formatting for workout sessions,
 * exercise performance history, and weight progression.
 */

/**
 * Retrieves the most recent completed workout sessions for a user.
 * 
 * @param {string|mongoose.Types.ObjectId} userId 
 * @param {number} [limit=5] 
 * @returns {Promise<Array>}
 */
async function getRecentSessions(userId, limit = 5) {
  if (!userId) return [];
  return await WorkoutSession.find({ userId })
    .sort({ date: -1, createdAt: -1 })
    .limit(limit)
    .lean();
}

/**
 * Retrieves historical set performance for a specific exercise.
 * 
 * @param {string|mongoose.Types.ObjectId} userId 
 * @param {string} exerciseName 
 * @param {number} [limit=5] 
 * @returns {Promise<Array>}
 */
async function getExercisePerformanceHistory(userId, exerciseName, limit = 5) {
  if (!userId || !exerciseName) return [];

  const sessions = await WorkoutSession.find({
    userId,
    'exercises.exerciseName': { $regex: new RegExp(exerciseName.trim(), 'i') }
  })
    .sort({ date: -1 })
    .limit(limit)
    .lean();

  const history = [];
  for (const session of sessions) {
    const matchedExercises = session.exercises.filter(ex => 
      ex.exerciseName.toLowerCase().includes(exerciseName.trim().toLowerCase())
    );
    for (const ex of matchedExercises) {
      history.push({
        sessionDate: session.date,
        workoutDayName: session.workoutDayName,
        exerciseName: ex.exerciseName,
        sets: ex.sets || [],
        notes: ex.notes || ''
      });
    }
  }

  return history.slice(0, limit);
}

/**
 * Computes workout statistics and consistency for a user.
 * 
 * @param {string|mongoose.Types.ObjectId} userId 
 * @returns {Promise<Object>}
 */
async function getWorkoutStats(userId) {
  if (!userId) {
    return { workoutsThisWeek: 0, totalWorkouts: 0, lastWorkoutDate: null, consistencyRate: 0 };
  }

  const totalWorkouts = await WorkoutSession.countDocuments({ userId });

  // Calculate workouts completed in the current calendar week (since Monday)
  const now = new Date();
  const startOfWeek = new Date(now);
  const dayOfWeek = now.getDay(); // 0 is Sunday, 1 is Monday...
  const daysToMonday = (dayOfWeek + 6) % 7;
  startOfWeek.setDate(now.getDate() - daysToMonday);
  startOfWeek.setHours(0, 0, 0, 0);

  const workoutsThisWeek = await WorkoutSession.countDocuments({
    userId,
    date: { $gte: startOfWeek }
  });

  const latestSession = await WorkoutSession.findOne({ userId })
    .sort({ date: -1 })
    .select('date')
    .lean();

  return {
    workoutsThisWeek,
    totalWorkouts,
    lastWorkoutDate: latestSession ? latestSession.date : null
  };
}

/**
 * Retrieves body weight history.
 * 
 * @param {string|mongoose.Types.ObjectId} userId 
 * @param {number} [limit=30] 
 * @returns {Promise<Array>}
 */
async function getWeightHistory(userId, limit = 30) {
  if (!userId) return [];
  return await WeightEntry.find({ userId })
    .sort({ date: -1, createdAt: -1 })
    .limit(limit)
    .lean();
}

/**
 * Compiles a comprehensive progress summary for frontend dashboards and AI context.
 * 
 * @param {string|mongoose.Types.ObjectId} userId 
 * @returns {Promise<Object>}
 */
async function getProgressSummary(userId) {
  const [user, stats, recentSessions, weightHistory, activeProgram] = await Promise.all([
    User.findById(userId).lean(),
    getWorkoutStats(userId),
    getRecentSessions(userId, 5),
    getWeightHistory(userId, 10),
    WorkoutProgram.findOne({ userId, isActive: true }).lean()
  ]);

  if (!user) {
    throw new Error('User not found.');
  }

  // Weight statistics
  const currentWeight = user.weight || (weightHistory.length > 0 ? weightHistory[0].weight : null);
  let previousWeight = null;
  let weightDelta = 0;

  if (weightHistory.length >= 2) {
    previousWeight = weightHistory[1].weight;
    weightDelta = Number((currentWeight - previousWeight).toFixed(2));
  } else if (weightHistory.length === 1 && user.weight && user.weight !== weightHistory[0].weight) {
    previousWeight = weightHistory[0].weight;
    weightDelta = Number((currentWeight - previousWeight).toFixed(2));
  }

  // Extract recent unique exercise performances
  const recentExercises = [];
  const seenExercise = new Set();

  for (const session of recentSessions) {
    for (const ex of session.exercises || []) {
      const lowerName = ex.exerciseName.toLowerCase();
      if (!seenExercise.has(lowerName)) {
        seenExercise.add(lowerName);
        recentExercises.push({
          exerciseName: ex.exerciseName,
          date: session.date,
          workoutDayName: session.workoutDayName,
          sets: ex.sets
        });
      }
    }
  }

  return {
    user: {
      id: user._id,
      name: user.name,
      goal: user.goal,
      targetDaysPerWeek: user.daysPerWeek || 3
    },
    stats: {
      workoutsThisWeek: stats.workoutsThisWeek,
      targetDaysPerWeek: user.daysPerWeek || 3,
      totalWorkouts: stats.totalWorkouts,
      lastWorkoutDate: stats.lastWorkoutDate
    },
    weight: {
      current: currentWeight,
      previous: previousWeight,
      delta: weightDelta,
      history: weightHistory
    },
    activeProgram: activeProgram ? {
      id: activeProgram._id,
      name: activeProgram.name,
      goal: activeProgram.goal,
      daysCount: activeProgram.days ? activeProgram.days.length : 0
    } : null,
    recentExercises: recentExercises.slice(0, 6),
    recentSessions: recentSessions.map(s => ({
      id: s._id,
      dayName: s.workoutDayName,
      date: s.date,
      durationMinutes: s.durationMinutes,
      exerciseCount: s.exercises ? s.exercises.length : 0,
      exercises: s.exercises
    }))
  };
}

/**
 * Formats relevant workout history and exercise performance into a clean, bounded
 * context block for the AI coaching system prompt.
 * 
 * @param {string|mongoose.Types.ObjectId} userId 
 * @param {string} [query=''] 
 * @returns {Promise<string>}
 */
async function formatWorkoutHistoryForAI(userId, query = '') {
  if (!userId) return 'No workout history available.';

  try {
    const [stats, recentSessions, activeProgram] = await Promise.all([
      getWorkoutStats(userId),
      getRecentSessions(userId, 3),
      WorkoutProgram.findOne({ userId, isActive: true }).lean()
    ]);

    const parts = [];

    // 1. Program summary
    if (activeProgram) {
      parts.push(`- Active Workout Program: "${activeProgram.name}" (${activeProgram.daysPerWeek} days/week, Goal: ${activeProgram.goal})`);
    } else {
      parts.push('- Active Workout Program: None generated yet.');
    }

    // 2. Consistency & stats
    parts.push(`- Workouts Completed This Week: ${stats.workoutsThisWeek}`);
    parts.push(`- Total Completed Sessions: ${stats.totalWorkouts}`);
    if (stats.lastWorkoutDate) {
      const daysAgo = Math.floor((Date.now() - new Date(stats.lastWorkoutDate).getTime()) / (1000 * 60 * 60 * 24));
      parts.push(`- Last Workout: ${daysAgo === 0 ? 'Today' : `${daysAgo} day(s) ago`}`);
    }

    // 3. Search query for specific exercises mentioned in user question (e.g. "incline dumbbell press", "bench", "squat")
    let targetedExerciseHistory = null;
    if (query && typeof query === 'string') {
      const lowerQuery = query.toLowerCase();
      // Scan recent sessions for any exercise whose name appears in the query
      for (const session of recentSessions) {
        for (const ex of session.exercises || []) {
          const exNameLower = ex.exerciseName.toLowerCase();
          // Check if full name or core words match
          const tokens = exNameLower.split(' ').filter(t => t.length > 3);
          const isMatch = lowerQuery.includes(exNameLower) || tokens.some(tok => lowerQuery.includes(tok));
          if (isMatch) {
            const specificHistory = await getExercisePerformanceHistory(userId, ex.exerciseName, 3);
            if (specificHistory.length > 0) {
              targetedExerciseHistory = {
                exerciseName: ex.exerciseName,
                history: specificHistory
              };
              break;
            }
          }
        }
        if (targetedExerciseHistory) break;
      }
    }

    if (targetedExerciseHistory) {
      parts.push(`\n**Targeted Performance History for "${targetedExerciseHistory.exerciseName}":**`);
      for (const entry of targetedExerciseHistory.history) {
        const formattedDate = new Date(entry.sessionDate).toISOString().split('T')[0];
        const setsStr = (entry.sets || []).map(s => `${s.weight} kg × ${s.reps} reps`).join(', ');
        parts.push(`  * ${formattedDate} (${entry.workoutDayName}): [${setsStr}]`);
      }
    } else if (recentSessions.length > 0) {
      // General recent workout log
      parts.push('\n**Recent Completed Sessions & Performance:**');
      for (const s of recentSessions) {
        const formattedDate = new Date(s.date).toISOString().split('T')[0];
        parts.push(`- ${formattedDate} — ${s.workoutDayName} (${s.durationMinutes || 45} mins):`);
        for (const ex of (s.exercises || []).slice(0, 4)) {
          const setDetails = (ex.sets || []).map(set => `${set.weight}kg × ${set.reps}`).join(', ');
          parts.push(`    • ${ex.exerciseName}: ${setDetails}`);
        }
      }
    } else {
      parts.push('- No workout sessions logged yet.');
    }

    return parts.join('\n');
  } catch (error) {
    console.error('Error formatting workout history for AI:', error.message);
    return 'Workout history temporarily unavailable.';
  }
}

module.exports = {
  getRecentSessions,
  getExercisePerformanceHistory,
  getWorkoutStats,
  getWeightHistory,
  getProgressSummary,
  formatWorkoutHistoryForAI
};
