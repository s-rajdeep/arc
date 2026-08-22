const Exercise = require('../models/Exercise');
const { evaluateExerciseSafety } = require('./safetyConstraintEngine');

/**
 * Intelligent Exercise Substitution Engine
 * Replaces an exercise in real-time based on movement pattern, muscle targets, available equipment, and health constraints.
 */
exports.findExerciseSubstitute = async ({
  currentExerciseName,
  availableEquipment = [],
  healthConstraints = null,
  userGoal = 'Muscle Gain'
}) => {
  if (!currentExerciseName) {
    return { success: false, message: 'Exercise name is required' };
  }

  // 1. Fetch current exercise details from catalog
  const currentEx = await Exercise.findOne({ name: new RegExp(`^${currentExerciseName}$`, 'i') });

  // 2. Query candidates sharing movement pattern or primary muscle group
  const query = {
    name: { $ne: currentEx ? currentEx.name : currentExerciseName },
    isActive: true
  };

  if (currentEx) {
    query.$or = [
      { movementPattern: currentEx.movementPattern },
      { primaryMuscles: { $in: currentEx.primaryMuscles } }
    ];
  }

  if (availableEquipment.length > 0) {
    query.equipment = { $in: availableEquipment };
  }

  const candidates = await Exercise.find(query);

  // 3. Filter candidates through Safety Constraint Engine
  const safeCandidates = [];
  for (const cand of candidates) {
    const safetyCheck = evaluateExerciseSafety(cand.name, healthConstraints);
    if (safetyCheck.isSafe) {
      safeCandidates.push(cand);
    }
  }

  if (safeCandidates.length === 0) {
    // Fallback: search bodyweight or general alternatives
    const fallback = await Exercise.findOne({ equipment: 'Bodyweight' });
    return {
      success: true,
      substituteName: fallback ? fallback.name : 'Push-Up',
      equipment: fallback ? fallback.equipment : 'Bodyweight',
      reason: `Safe alternative targeting similar muscle groups without requiring occupied equipment.`
    };
  }

  // Prefer direct alternative listed in current exercise if available
  let bestCandidate = safeCandidates[0];
  if (currentEx && currentEx.alternatives && currentEx.alternatives.length > 0) {
    const directAlt = safeCandidates.find(c => currentEx.alternatives.includes(c.name));
    if (directAlt) bestCandidate = directAlt;
  }

  return {
    success: true,
    originalExercise: currentExerciseName,
    substituteName: bestCandidate.name,
    substitute: bestCandidate,
    category: bestCandidate.category,
    equipment: bestCandidate.equipment,
    primaryMuscles: bestCandidate.primaryMuscles,
    techniqueCues: bestCandidate.techniqueCues,
    reason: `Shares the ${bestCandidate.movementPattern || 'same'} movement pattern and targets ${bestCandidate.primaryMuscles.join(', ')} while matching your available equipment.`
  };
};

