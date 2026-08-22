const PersonalRecord = require('../models/PersonalRecord');
const Exercise = require('../models/Exercise');

/**
 * Calculate Estimated 1 Rep Max using Epley formula: Weight * (1 + Reps / 30)
 * Note: Only mathematically reliable for reps <= 12
 */
exports.calculateEstimated1RM = (weight, reps) => {
  if (!weight || weight <= 0 || !reps || reps <= 0) return 0;
  if (reps === 1) return weight;
  // If reps are high (> 15), 1RM extrapolation becomes highly theoretical
  const cappedReps = Math.min(reps, 15);
  return Math.round(weight * (1 + cappedReps / 30) * 10) / 10;
};

/**
 * Process a logged workout session to check for new PRs
 * Returns an array of newly broken personal records
 */
exports.processSessionPRs = async (userId, sessionId, exercises) => {
  if (!userId || !exercises || !Array.isArray(exercises)) return [];

  const newPRs = [];

  for (const ex of exercises) {
    const exerciseName = ex.exerciseName;
    if (!exerciseName || !ex.sets || !Array.isArray(ex.sets)) continue;

    // Find existing PR record
    let prDoc = await PersonalRecord.findOne({ userId, exerciseName });
    let exerciseId = ex.exerciseId;

    if (!exerciseId) {
      const catalogEx = await Exercise.findOne({ name: new RegExp(`^${exerciseName}$`, 'i') });
      if (catalogEx) exerciseId = catalogEx._id;
    }

    let isNewDoc = false;
    if (!prDoc) {
      prDoc = new PersonalRecord({
        userId,
        exerciseName,
        exerciseId,
        heaviestWeightKg: 0,
        heaviestWeightReps: 0,
        bestEstimated1RMKg: 0,
        bestVolumeSetKg: 0,
        bestRepsCount: 0,
        bestRepsWeightKg: 0
      });
      isNewDoc = true;
    }

    let prBrokenInThisSession = false;
    const sessionBrokenTypes = [];

    for (const set of ex.sets) {
      if (set.completed === false || !set.weight || set.weight <= 0 || !set.reps || set.reps <= 0) {
        continue;
      }

      const weight = Number(set.weight);
      const reps = Number(set.reps);
      const e1rm = exports.calculateEstimated1RM(weight, reps);
      const setVolume = weight * reps;

      // 1. Heaviest Load PR
      if (weight > prDoc.heaviestWeightKg) {
        const prev = prDoc.heaviestWeightKg;
        prDoc.heaviestWeightKg = weight;
        prDoc.heaviestWeightReps = reps;
        prBrokenInThisSession = true;
        sessionBrokenTypes.push({
          type: 'Heaviest Weight',
          value: `${weight} kg × ${reps} reps`,
          previous: prev > 0 ? `${prev} kg` : 'None'
        });
      }

      // 2. Best Estimated 1RM PR (for compound/relevant lifts)
      if (e1rm > prDoc.bestEstimated1RMKg) {
        const prev1RM = prDoc.bestEstimated1RMKg;
        prDoc.bestEstimated1RMKg = e1rm;
        prBrokenInThisSession = true;
        sessionBrokenTypes.push({
          type: 'Estimated 1RM',
          value: `${e1rm} kg (via ${weight}kg × ${reps})`,
          previous: prev1RM > 0 ? `${prev1RM} kg` : 'None'
        });
      }

      // 3. Best Volume Set PR
      if (setVolume > prDoc.bestVolumeSetKg) {
        prDoc.bestVolumeSetKg = setVolume;
      }

      // 4. Max Reps at or above heaviest load
      if (reps > prDoc.bestRepsCount && weight >= (prDoc.heaviestWeightKg * 0.85)) {
        prDoc.bestRepsCount = reps;
        prDoc.bestRepsWeightKg = weight;
      }
    }

    if (prBrokenInThisSession) {
      prDoc.achievedAt = new Date();
      prDoc.sessionId = sessionId;
      await prDoc.save();

      newPRs.push({
        exerciseName,
        records: sessionBrokenTypes
      });
    } else if (isNewDoc && prDoc.heaviestWeightKg > 0) {
      await prDoc.save();
    }
  }

  return newPRs;
};

/**
 * Retrieve all PRs for a user
 */
exports.getUserPRs = async (userId) => {
  if (!userId) return [];
  return await PersonalRecord.find({ userId }).sort({ achievedAt: -1, heaviestWeightKg: -1 });
};
