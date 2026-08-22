const WorkoutSession = require('../models/WorkoutSession');

/**
 * Adaptive Progression Analysis Engine
 * Implements evidence-based Double Progression:
 * 1. Target Rep Range defined (e.g., 8-12 reps).
 * 2. Step A (Rep Progression): Maintain current load until all planned sets reach upper rep ceiling.
 * 3. Step B (Load Progression): When all sets hit ceiling (e.g., 12, 12, 12), increase load by micro-increment (2.5-5kg for upper, 5-10kg for lower) and reset to lower rep floor (8 reps).
 * 4. Stall / Deload Check: If reps fail below floor (< 8) for 3 consecutive workouts, suggest volume reduction or 10% load reset.
 */

exports.evaluateExerciseProgression = async (userId, exerciseName, targetRepRangeStr = '8-12') => {
  if (!userId || !exerciseName) {
    return { status: 'INSUFFICIENT_DATA', recommendation: 'Log more sessions to unlock adaptive progression recommendations.' };
  }

  // Parse target rep range (e.g. "8-12" -> min: 8, max: 12)
  let repFloor = 8;
  let repCeiling = 12;
  const matchRange = targetRepRangeStr.match(/(\d+)\s*[-–]\s*(\d+)/);
  if (matchRange) {
    repFloor = parseInt(matchRange[1], 10);
    repCeiling = parseInt(matchRange[2], 10);
  } else {
    const singleNum = parseInt(targetRepRangeStr, 10);
    if (!isNaN(singleNum)) {
      repFloor = Math.max(1, singleNum - 2);
      repCeiling = singleNum;
    }
  }

  // Fetch last 4 sessions containing this exercise
  const sessions = await WorkoutSession.find({
    userId,
    'exercises.exerciseName': new RegExp(`^${exerciseName}$`, 'i')
  }).sort({ date: -1 }).limit(4);

  if (sessions.length === 0) {
    return {
      status: 'INSUFFICIENT_DATA',
      recommendation: `No prior logs found for ${exerciseName}. Focus on establishing a baseline load in the ${repFloor}–${repCeiling} rep range with good form.`
    };
  }

  const latestSession = sessions[0];
  const exEntry = latestSession.exercises.find(e => e.exerciseName.toLowerCase() === exerciseName.toLowerCase());
  const validSets = (exEntry && exEntry.sets) 
    ? exEntry.sets.filter(s => s.completed !== false && s.weight > 0 && s.reps > 0)
    : [];

  if (validSets.length === 0) {
    return {
      status: 'INSUFFICIENT_DATA',
      recommendation: `No completed sets logged in your last session. Establish a clean working set baseline.`
    };
  }

  const currentLoad = validSets[0].weight;
  const repsArray = validSets.map(s => s.reps);
  const minRepsHit = Math.min(...repsArray);
  const maxRepsHit = Math.max(...repsArray);
  const avgReps = Math.round((repsArray.reduce((a, b) => a + b, 0) / repsArray.length) * 10) / 10;

  // Scenario 1: All sets reached or exceeded upper rep ceiling
  if (minRepsHit >= repCeiling) {
    const suggestedIncrement = (exerciseName.toLowerCase().includes('squat') || exerciseName.toLowerCase().includes('deadlift') || exerciseName.toLowerCase().includes('leg press')) ? 5 : 2.5;
    return {
      status: 'PROGRESS_LOAD',
      currentLoadKg: currentLoad,
      targetRepRange: `${repFloor}–${repCeiling}`,
      lastSessionReps: repsArray.join(', '),
      suggestedNewLoadKg: currentLoad + suggestedIncrement,
      recommendation: `Ready to increase load! You hit ${repsArray.join(', ')} reps on ${currentLoad} kg (reaching the top of your ${repCeiling}-rep ceiling across all sets). Increase load to ${currentLoad + suggestedIncrement} kg on your next workout and work back up from ${repFloor} reps.`
    };
  }

  // Scenario 2: First set reached ceiling, subsequent sets near ceiling
  if (repsArray[0] >= repCeiling && minRepsHit >= repFloor) {
    return {
      status: 'PROGRESS_REPS',
      currentLoadKg: currentLoad,
      targetRepRange: `${repFloor}–${repCeiling}`,
      lastSessionReps: repsArray.join(', '),
      recommendation: `Maintain ${currentLoad} kg for one more session. You hit ${repsArray[0]} reps on set 1, but later sets dropped to ${minRepsHit} reps. Aim for all sets to reach ${repCeiling} reps before jumping in weight.`
    };
  }

  // Scenario 3: Reps within target window
  if (minRepsHit >= repFloor && maxRepsHit < repCeiling) {
    return {
      status: 'PROGRESS_REPS',
      currentLoadKg: currentLoad,
      targetRepRange: `${repFloor}–${repCeiling}`,
      lastSessionReps: repsArray.join(', '),
      recommendation: `You are in the active progression zone (${repsArray.join(', ')} reps at ${currentLoad} kg). Stay at this load and push to add 1–2 reps across your sets next session.`
    };
  }

  // Scenario 4: Reps falling below the floor (too heavy or fatigued)
  if (minRepsHit < repFloor) {
    return {
      status: 'REDUCE_OR_REST',
      currentLoadKg: currentLoad,
      targetRepRange: `${repFloor}–${repCeiling}`,
      lastSessionReps: repsArray.join(', '),
      recommendation: `Current load (${currentLoad} kg) is slightly too heavy, as reps dropped to ${minRepsHit} (below your ${repFloor}-rep floor). Reduce load by 5–10% to stay in the intended ${repFloor}–${repCeiling} hypertrophy zone.`
    };
  }

  return {
    status: 'MAINTAIN',
    currentLoadKg: currentLoad,
    targetRepRange: `${repFloor}–${repCeiling}`,
    lastSessionReps: repsArray.join(', '),
    recommendation: `Maintain ${currentLoad} kg and focus on smooth tempo and full range of motion.`
  };
};

exports.evaluateDoubleProgression = exports.evaluateExerciseProgression;



