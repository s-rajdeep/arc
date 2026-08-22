import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { getProgressSummary, logWeightEntry, getUserById } from '../services/api';
import './Progress.css';

/**
 * Progress Page — Day 6 Polished Analytics & History
 * 
 * Displays:
 * 1. Body weight metrics (current, previous, delta) & weight check-in modal.
 * 2. Weekly workout consistency meter & total sessions completed.
 * 3. Recent exercise performance logs (actual weight × reps).
 * 4. Recent completed workout sessions list.
 */

const Progress = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [progressData, setProgressData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Weight entry form state
  const [newWeight, setNewWeight] = useState('');
  const [weightNotes, setWeightNotes] = useState('');
  const [savingWeight, setSavingWeight] = useState(false);
  const [showWeightModal, setShowWeightModal] = useState(false);

  useEffect(() => {
    loadProgress();
  }, []);

  const loadProgress = async () => {
    const userId = localStorage.getItem('arc_user_id');
    if (!userId) {
      setLoading(false);
      return;
    }

    try {
      const userData = await getUserById(userId);
      setUser(userData);

      const res = await getProgressSummary(userId);
      if (res && res.progress) {
        setProgressData(res.progress);
        if (userData.weight) {
          setNewWeight(userData.weight);
        }
      }
    } catch (err) {
      console.error('Error loading progress:', err);
      setError(err.message || 'Failed to load progress summary.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogWeight = async (e) => {
    e.preventDefault();
    if (!user || !newWeight) return;

    const parsedWeight = parseFloat(newWeight);
    if (isNaN(parsedWeight) || parsedWeight < 20 || parsedWeight > 500) {
      setError('Please enter a realistic weight value between 20 kg and 500 kg.');
      return;
    }

    setSavingWeight(true);
    setError('');
    setSuccessMessage('');

    try {
      await logWeightEntry(user._id, parsedWeight, new Date(), weightNotes);
      setSuccessMessage(`Logged new body weight: ${parsedWeight} kg`);
      setShowWeightModal(false);
      setWeightNotes('');
      await loadProgress();
    } catch (err) {
      console.error('Error logging weight:', err);
      setError(err.message || 'Failed to record weight entry.');
    } finally {
      setSavingWeight(false);
      setTimeout(() => setSuccessMessage(''), 4000);
    }
  };

  if (loading) {
    return (
      <div className="progress-container">
        <div className="progress-loading">
          <div className="spinner-mini" style={{ width: '28px', height: '28px', margin: '0 auto 1rem' }}></div>
          <p>Loading your progress history...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="progress-container">
        <div className="no-profile-card">
          <div className="empty-icon">📈</div>
          <h2>Create Profile to Track Progress</h2>
          <p>Set up your profile and log workouts to view consistency, strength progression, and weight metrics.</p>
          <button className="primary-btn" onClick={() => navigate('/profile')}>
            Set Up Fitness Profile →
          </button>
        </div>
      </div>
    );
  }

  const { stats, weight, recentExercises, recentSessions, activeProgram } = progressData || {
    stats: { workoutsThisWeek: 0, targetDaysPerWeek: user.daysPerWeek || 3, totalWorkouts: 0 },
    weight: { current: user.weight, previous: null, delta: 0, history: [] },
    recentExercises: [],
    recentSessions: [],
    activeProgram: null
  };

  const consistencyRate = Math.min(100, Math.round((stats.workoutsThisWeek / (stats.targetDaysPerWeek || 3)) * 100));

  return (
    <div className="progress-container">
      <div className="progress-header">
        <div>
          <h1>Progress & Performance</h1>
          <p className="progress-subtitle">
            Track body metrics, training consistency, and progressive overload history.
          </p>
        </div>

        <div className="header-actions">
          <button
            className="log-weight-btn"
            onClick={() => setShowWeightModal(true)}
          >
            + Log Body Weight
          </button>
          <Link to="/workout" className="start-session-link">
            ▶ Train Now
          </Link>
        </div>
      </div>

      {successMessage && <div className="progress-banner success">{successMessage}</div>}
      {error && <div className="progress-banner error">{error}</div>}

      {/* Top Metrics Grid */}
      <div className="metrics-grid">
        {/* Metric 1: Weight Overview */}
        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-title">Body Weight</span>
            <span className="metric-icon">⚖️</span>
          </div>
          <div className="metric-main">
            <span className="metric-value">{weight.current ? `${weight.current} kg` : '—'}</span>
            {weight.previous !== null && weight.previous !== undefined && (
              <span className={`metric-delta ${weight.delta < 0 ? 'loss' : weight.delta > 0 ? 'gain' : 'neutral'}`}>
                {weight.delta > 0 ? `+${weight.delta}` : weight.delta} kg vs previous ({weight.previous} kg)
              </span>
            )}
          </div>
          <div className="metric-footer">
            <span className="footer-label">Total entries: {weight.history ? weight.history.length : 0}</span>
            <button className="quick-action-link" onClick={() => setShowWeightModal(true)}>
              + Check In
            </button>
          </div>
        </div>

        {/* Metric 2: Weekly Consistency */}
        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-title">Consistency This Week</span>
            <span className="metric-icon">📅</span>
          </div>
          <div className="metric-main">
            <span className="metric-value">{stats.workoutsThisWeek} / {stats.targetDaysPerWeek || 3}</span>
            <span className="metric-delta neutral">
              {stats.workoutsThisWeek >= (stats.targetDaysPerWeek || 3) ? '🎯 Weekly target met!' : `${(stats.targetDaysPerWeek || 3) - stats.workoutsThisWeek} more to hit goal`}
            </span>
          </div>
          <div className="progress-bar-wrapper">
            <div className="progress-bar-fill" style={{ width: `${consistencyRate}%` }}></div>
          </div>
          <div className="metric-footer">
            <span className="footer-label">Target: {stats.targetDaysPerWeek || 3} days/wk</span>
            <span className="footer-label">{consistencyRate}% Completed</span>
          </div>
        </div>

        {/* Metric 3: Total Completed Sessions */}
        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-title">Total Workouts Completed</span>
            <span className="metric-icon">🏆</span>
          </div>
          <div className="metric-main">
            <span className="metric-value">{stats.totalWorkouts}</span>
            <span className="metric-delta neutral">
              Program: {activeProgram ? activeProgram.name : 'Active Split'}
            </span>
          </div>
          <div className="metric-footer">
            <span className="footer-label">
              Last workout: {stats.lastWorkoutDate ? new Date(stats.lastWorkoutDate).toLocaleDateString() : 'None yet'}
            </span>
            <Link to="/workout" className="quick-action-link">
              Train Now →
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="progress-main-grid">
        {/* Left Column: Recent Exercise Performance */}
        <div className="progress-section">
          <div className="section-title-row">
            <h2>Recent Exercise Performance</h2>
            <span className="section-badge">Actual Logged Sets</span>
          </div>

          {recentExercises.length === 0 ? (
            <div className="empty-section-card">
              <span className="empty-icon-sm">🏋️</span>
              <p>No exercise sets logged yet. Complete a workout session to track your progressive overload.</p>
              <Link to="/workout" className="primary-btn sm">
                Start a Workout
              </Link>
            </div>
          ) : (
            <div className="recent-exercises-list">
              {recentExercises.map((ex, idx) => (
                <div key={idx} className="exercise-performance-card">
                  <div className="ex-perf-header">
                    <div>
                      <h4>{ex.exerciseName}</h4>
                      <span className="session-tag">{ex.workoutDayName} • {new Date(ex.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    </div>
                  </div>

                  <div className="performance-sets-row">
                    {ex.sets && ex.sets.map((set, sIdx) => (
                      <div key={sIdx} className="set-chip">
                        <span className="set-chip-num">Set {set.setNumber || sIdx + 1}</span>
                        <span className="set-chip-data"><strong>{set.weight} kg</strong> × {set.reps} reps</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Weight History & Recent Sessions */}
        <div className="progress-sidebar">
          {/* Weight Log Table */}
          <div className="sidebar-section-card">
            <div className="section-title-row">
              <h3>Weight History</h3>
              <button className="text-action-btn" onClick={() => setShowWeightModal(true)}>
                + Add
              </button>
            </div>

            {(!weight.history || weight.history.length === 0) ? (
              <p className="no-data-text">No weight logs recorded yet.</p>
            ) : (
              <div className="weight-history-list">
                {weight.history.slice(0, 6).map((entry, idx) => (
                  <div key={idx} className="weight-entry-row">
                    <div className="weight-entry-date">
                      {new Date(entry.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </div>
                    <div className="weight-entry-val">
                      <strong>{entry.weight} kg</strong>
                    </div>
                    {entry.notes && <div className="weight-entry-notes">{entry.notes}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Workout Sessions */}
          <div className="sidebar-section-card">
            <div className="section-title-row">
              <h3>Recent Sessions</h3>
              <Link to="/workout" className="text-action-btn">
                Log New
              </Link>
            </div>

            {(!recentSessions || recentSessions.length === 0) ? (
              <p className="no-data-text">No completed sessions logged yet.</p>
            ) : (
              <div className="sessions-mini-list">
                {recentSessions.slice(0, 4).map((s, idx) => (
                  <div key={idx} className="session-mini-card">
                    <div className="mini-session-header">
                      <span className="mini-session-day">{s.dayName}</span>
                      <span className="mini-session-date">{new Date(s.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                    </div>
                    <div className="mini-session-meta">
                      <span>⏱ {s.durationMinutes || 45} mins</span>
                      <span>•</span>
                      <span>{s.exerciseCount} exercises logged</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Log Body Weight Modal */}
      {showWeightModal && (
        <div className="modal-overlay" onClick={() => setShowWeightModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Log Body Weight</h3>
              <button className="close-btn" onClick={() => setShowWeightModal(false)}>✕</button>
            </div>

            <form onSubmit={handleLogWeight}>
              <div className="form-group">
                <label>Body Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  min="20"
                  max="500"
                  required
                  placeholder="e.g. 75.5"
                  value={newWeight}
                  onChange={(e) => setNewWeight(e.target.value)}
                  className="modal-input"
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label>Notes (optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Morning fasted weight"
                  value={weightNotes}
                  onChange={(e) => setWeightNotes(e.target.value)}
                  className="modal-input"
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => setShowWeightModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-btn"
                  disabled={savingWeight}
                >
                  {savingWeight ? 'Saving...' : 'Save Weight'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Progress;

