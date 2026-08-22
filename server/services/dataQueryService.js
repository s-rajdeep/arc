const WorkoutSession = require('../models/WorkoutSession');
const PersonalRecord = require('../models/PersonalRecord');
const WeightEntry = require('../models/WeightEntry');
const Routine = require('../models/Routine');

/**
 * Service to aggregate specific metrics for "Ask About My Data" queries
 */

exports.getUserDataSnapshot = async (userId) => {
  if (!userId) return null;

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  // 1. Fetch sessions
  const sessions = await WorkoutSession.find({ userId }).sort({ date: -1 }).limit(20);
  const recentSessions = sessions.filter(s => s.date >= thirtyDaysAgo);
  const lastWeekSessions = sessions.filter(s => s.date >= sevenDaysAgo);

  // 2. Fetch PRs
  const prs = await PersonalRecord.find({ userId }).sort({ achievedAt: -1 }).limit(10);

  // 3. Fetch Weight trend
  const weights = await WeightEntry.find({ userId }).sort({ date: -1 }).limit(8);

  // 4. Calculate Muscle Group & Movement Frequency
  const exerciseFrequency = {};
  let totalVolume30d = 0;

  for (const session of recentSessions) {
    for (const ex of session.exercises || []) {
      const name = ex.exerciseName;
      if (!exerciseFrequency[name]) {
        exerciseFrequency[name] = { sessions: 0, totalSets: 0, highestLoad: 0 };
      }
      exerciseFrequency[name].sessions += 1;

      for (const set of ex.sets || []) {
        if (set.completed !== false && set.weight > 0 && set.reps > 0) {
          exerciseFrequency[name].totalSets += 1;
          totalVolume30d += (set.weight * set.reps);
          if (set.weight > exerciseFrequency[name].highestLoad) {
            exerciseFrequency[name].highestLoad = set.weight;
          }
        }
      }
    }
  }

  // 5. Active routine
  const activeRoutine = await Routine.findOne({ userId, isActive: true });

  return {
    totalWorkoutsAllTime: sessions.length,
    workoutsLast30Days: recentSessions.length,
    workoutsLast7Days: lastWeekSessions.length,
    totalVolumeKg30Days: Math.round(totalVolume30d),
    activeRoutineName: activeRoutine ? activeRoutine.name : 'Custom Split',
    recentPRs: prs.map(p => ({
      exercise: p.exerciseName,
      heaviest: `${p.heaviestWeightKg} kg × ${p.heaviestWeightReps} reps`,
      est1RM: `${p.bestEstimated1RMKg} kg`,
      date: p.achievedAt
    })),
    mostFrequentExercises: Object.entries(exerciseFrequency)
      .sort((a, b) => b[1].sessions - a[1].sessions)
      .slice(0, 5)
      .map(([name, data]) => ({ name, sessions: data.sessions, totalSets: data.totalSets, topWeight: `${data.highestLoad} kg` })),
    weightTrajectory: weights.map(w => ({ weight: `${w.weight} kg`, date: w.date.toISOString().split('T')[0] }))
  };
};

/**
 * Format user data snapshot for direct injection into AI context
 */
exports.formatDataSnapshotForPrompt = (snapshot) => {
  if (!snapshot) return '';

  const lines = [
    '=== USER ACTUAL PERFORMANCE DATA SNAPSHOT ===',
    `• Total Workouts All-Time: ${snapshot.totalWorkoutsAllTime}`,
    `• Monthly Consistency (Last 30 Days): ${snapshot.workoutsLast30Days} sessions completed`,
    `• Weekly Consistency (Last 7 Days): ${snapshot.workoutsLast7Days} sessions completed`,
    `• Monthly Training Volume: ${snapshot.totalVolumeKg30Days.toLocaleString()} kg lifted`,
    `• Active Program/Routine: ${snapshot.activeRoutineName}`
  ];

  if (snapshot.recentPRs && snapshot.recentPRs.length > 0) {
    lines.push('• Verified Personal Records (PRs):');
    snapshot.recentPRs.forEach(pr => {
      lines.push(`  - ${pr.exercise}: ${pr.heaviest} (Est. 1RM: ${pr.est1RM})`);
    });
  }

  if (snapshot.mostFrequentExercises && snapshot.mostFrequentExercises.length > 0) {
    lines.push('• Most Frequently Trained Movements (Last 30 Days):');
    snapshot.mostFrequentExercises.forEach(ex => {
      lines.push(`  - ${ex.name}: ${ex.sessions} workouts (${ex.totalSets} sets total, top load: ${ex.topWeight})`);
    });
  }

  if (snapshot.weightTrajectory && snapshot.weightTrajectory.length > 0) {
    lines.push('• Recent Body Weight Trajectory:');
    snapshot.weightTrajectory.forEach(w => {
      lines.push(`  - ${w.date}: ${w.weight}`);
    });
  }

  lines.push('=============================================');
  return lines.join('\n');
};
