import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { getUserById, getCurrentWorkout, getProgressSummary } from '../services/api';
import './Dashboard.css';

/**
 * Dashboard — Athlete Command Center
 */
const Dashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [program, setProgram] = useState(null);
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    const userId = localStorage.getItem('arc_user_id');
    if (userId) {
      try {
        const userData = await getUserById(userId);
        setUser(userData);

        const [workoutRes, progressRes] = await Promise.allSettled([
          getCurrentWorkout(userId),
          getProgressSummary(userId)
        ]);

        if (workoutRes.status === 'fulfilled' && workoutRes.value?.program) {
          setProgram(workoutRes.value.program);
        }

        if (progressRes.status === 'fulfilled' && progressRes.value?.progress) {
          setProgress(progressRes.value.progress);
        }
      } catch (err) {
        console.error('Error loading dashboard user data:', err);
        setError('Unable to load profile data.');
      }
    }

    setLoading(false);
  };

  const getGreeting = (name) => {
    const hour = new Date().getHours();
    let timeGreeting = 'Good evening';
    if (hour < 12) timeGreeting = 'Good morning';
    else if (hour < 18) timeGreeting = 'Good afternoon';
    return `${timeGreeting}, ${name || 'Athlete'}`;
  };

  if (loading) {
    return (
      <div className="dashboard-container container">
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="dashboard-container container">
        <div className="no-profile-hero">
          <h2>Welcome to Arc</h2>
          <p>
            Complete your profile to generate personalized workout routines and track progress.
          </p>
          <button className="btn btn-primary" onClick={() => navigate('/profile')}>
            Set Up Fitness Profile
          </button>
        </div>
      </div>
    );
  }

  const workoutsThisWeek = progress?.stats?.workoutsThisWeek || 0;
  const targetDays = user.daysPerWeek || 4;
  const consistencyPercent = Math.min(100, Math.round((workoutsThisWeek / targetDays) * 100));
  const currentWeight = progress?.weight?.current || user.weight;
  const weightDelta = progress?.weight?.delta;
  const nextWorkoutDay = program?.days?.[0];
  const recentPR = progress?.personalRecords?.[0];

  return (
    <div className="dashboard-container container">
      {/* Header */}
      <div className="dashboard-header">
        <div>
          <h1 className="greeting-title">{getGreeting(user.name || user.username)}</h1>
          <p className="dashboard-subtitle">
            Goal: <strong>{user.goal || 'General Fitness'}</strong> • {user.experience || 'Beginner'} • {user.daysPerWeek || 4} Days/Week Target
          </p>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {/* TOP: TODAY'S FOCUS */}
      <section className="dash-focus-card">
        <div className="focus-header">
          <span className="section-label">Today's Focus</span>
          <span className="focus-split-name">{program ? program.name : 'No Active Split'}</span>
        </div>

        {program && nextWorkoutDay ? (
          <div className="focus-body">
            <div className="focus-left">
              <h2 className="focus-day-title">{nextWorkoutDay.name}</h2>
              <div className="focus-exercises-row">
                {(nextWorkoutDay.exercises || []).map((ex, idx) => (
                  <span key={idx} className="focus-ex-pill">
                    {ex.name || ex.exerciseName}
                  </span>
                ))}
              </div>
            </div>

            <div className="focus-actions">
              <button
                className="btn btn-primary btn-focus-start"
                onClick={() => navigate('/workout')}
              >
                Start Workout
              </button>
            </div>
          </div>
        ) : (
          <div className="focus-empty">
            <p>No active routine programmed yet.</p>
            <button className="btn btn-primary btn-sm" onClick={() => navigate('/workout')}>
              Generate or Build Workout
            </button>
          </div>
        )}
      </section>

      {/* MIDDLE: PROGRESS SNAPSHOT */}
      <section className="dash-snapshot-section">
        <h2 className="snapshot-title">Progress Snapshot</h2>
        <div className="snapshot-grid">
          {/* Consistency */}
          <div className="snapshot-card">
            <span className="snapshot-label">Weekly Consistency</span>
            <div className="snapshot-val-row">
              <span className="snapshot-value">{workoutsThisWeek} / {targetDays}</span>
              <span className="snapshot-unit">completed</span>
            </div>
            <div className="snapshot-progress-track">
              <div className="snapshot-progress-fill" style={{ width: `${consistencyPercent}%` }}></div>
            </div>
            <span className="snapshot-subtext">{consistencyPercent}% of weekly target</span>
          </div>

          {/* Weight Trend */}
          <div className="snapshot-card">
            <span className="snapshot-label">Body Weight</span>
            <div className="snapshot-val-row">
              <span className="snapshot-value">{currentWeight ? `${currentWeight} kg` : '—'}</span>
              {weightDelta !== undefined && weightDelta !== null && weightDelta !== 0 && (
                <span className="snapshot-delta">
                  {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg
                </span>
              )}
            </div>
            <Link to="/progress" className="snapshot-link">Log Check-In →</Link>
          </div>

          {/* PR / Heaviest Lift */}
          <div className="snapshot-card">
            <span className="snapshot-label">Recent PR</span>
            {recentPR ? (
              <>
                <div className="snapshot-val-row">
                  <span className="snapshot-value-highlight">{recentPR.exerciseName}</span>
                </div>
                <span className="snapshot-subtext">{recentPR.heaviestWeightKg} kg × {recentPR.heaviestWeightReps} reps</span>
              </>
            ) : (
              <>
                <div className="snapshot-val-row">
                  <span className="snapshot-value">{progress?.stats?.totalWorkouts || 0}</span>
                  <span className="snapshot-unit">workouts</span>
                </div>
                <span className="snapshot-subtext">Total logged sessions</span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* BOTTOM: QUICK ACTIONS & RECENT ACTIVITY */}
      <section className="dash-bottom-section">
        {/* Recent Workouts */}
        <div className="dash-activity-card">
          <div className="dash-card-header">
            <h3>Recent Sessions</h3>
            <Link to="/progress" className="dash-text-link">All History →</Link>
          </div>

          {progress?.recentSessions && progress.recentSessions.length > 0 ? (
            <div className="activity-list">
              {progress.recentSessions.slice(0, 3).map((s, idx) => (
                <div key={idx} className="activity-row">
                  <div>
                    <strong>{s.dayName}</strong>
                    <span className="activity-date">{new Date(s.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                  </div>
                  <span className="activity-meta">{s.durationMinutes || 45} mins • {s.exerciseCount} exercises</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-activity">
              <p>No workout sessions logged yet.</p>
              <button className="btn btn-secondary btn-xs" onClick={() => navigate('/workout')}>
                Log a Session
              </button>
            </div>
          )}
        </div>

        {/* Quick Actions Hub */}
        <div className="dash-actions-card">
          <div className="dash-card-header">
            <h3>Quick Actions</h3>
          </div>
          <div className="quick-action-buttons">
            <button className="quick-btn" onClick={() => navigate('/workout')}>
              <span className="qb-title">Train Now</span>
              <span className="qb-desc">Log active split or personal workout</span>
            </button>
            <button className="quick-btn" onClick={() => navigate('/nutrition')}>
              <span className="qb-title">Log Meal</span>
              <span className="qb-desc">Record food items & check daily macros</span>
            </button>
            <button className="quick-btn" onClick={() => navigate('/coach')}>
              <span className="qb-title">Ask Coach</span>
              <span className="qb-desc">Get science-backed training advice</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Dashboard;
