import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import { checkHealth, getUserById, getCurrentWorkout, getProgressSummary } from '../services/api';
import './Dashboard.css';

/**
 * Dashboard — Day 5
 *
 * Displays dynamic user profile stats, active workout program overview,
 * weekly training consistency, and quick links to Workout, Coach, and Progress.
 */
const Dashboard = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState('Checking...');
  const [user, setUser] = useState(null);
  const [program, setProgram] = useState(null);
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    // Check backend health
    try {
      await checkHealth();
      setStatus('Connected');
    } catch (err) {
      setStatus('Disconnected');
    }

    // Load user profile & workout/progress data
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
        setError('Unable to load profile data.');
        localStorage.removeItem('arc_user_id');
      }
    }

    setLoading(false);
  };

  if (loading) {
    return (
      <div className="dashboard-container">
        <div className="dashboard-loading">Loading dashboard...</div>
      </div>
    );
  }

  // No profile created yet — show prompt
  if (!user) {
    return (
      <div className="dashboard-container">
        <div className="dashboard-header">
          <h1>Dashboard</h1>
          <StatusBadge status={status} />
        </div>

        <div className="no-profile">
          <h2>Welcome to Arc</h2>
          <p>Set up your fitness profile to get started.</p>
          <button className="setup-btn" onClick={() => navigate('/profile')}>
            Create Profile
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <div>
          <h1>Welcome, {user.name}</h1>
          <p className="dashboard-subtitle">Here's your fitness overview & training status</p>
        </div>
        <StatusBadge status={status} />
      </div>

      {error && <div className="dashboard-error">{error}</div>}

      <div className="dashboard-grid">
        {/* User Stats */}
        <div className="dash-card">
          <h3>Your Stats</h3>
          <div className="stat-list">
            {user.age && <div className="stat-item"><span className="stat-label">Age</span><span className="stat-value">{user.age} years</span></div>}
            {user.height && <div className="stat-item"><span className="stat-label">Height</span><span className="stat-value">{user.height} cm</span></div>}
            {user.weight && <div className="stat-item"><span className="stat-label">Weight</span><span className="stat-value">{user.weight} kg</span></div>}
            {!user.age && !user.height && !user.weight && (
              <p className="placeholder-text">No stats recorded yet. <Link to="/profile">Update your profile</Link>.</p>
            )}
          </div>
        </div>

        {/* Current Goal */}
        <div className="dash-card">
          <h3>Current Goal</h3>
          <div className="goal-display">
            <span className="goal-badge">{user.goal || 'Not set'}</span>
          </div>
          {progress?.stats && (
            <div className="dash-consistency-hint">
              <span>Workouts this week: <strong>{progress.stats.workoutsThisWeek} / {user.daysPerWeek || 3}</strong></span>
            </div>
          )}
        </div>

        {/* Training Info */}
        <div className="dash-card">
          <h3>Training Split</h3>
          <div className="stat-list">
            <div className="stat-item">
              <span className="stat-label">Experience</span>
              <span className="stat-value">{user.experience || 'Not set'}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Frequency</span>
              <span className="stat-value">{user.daysPerWeek ? `${user.daysPerWeek} days/week` : '—'}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Equipment</span>
              <span className="stat-value">
                {user.equipment && user.equipment.length > 0
                  ? user.equipment.join(', ')
                  : 'Not specified'}
              </span>
            </div>
          </div>
        </div>

        {/* Nutrition */}
        <div className="dash-card">
          <h3>Nutrition</h3>
          <div className="stat-list">
            <div className="stat-item">
              <span className="stat-label">Diet</span>
              <span className="stat-value">{user.diet || 'No Preference'}</span>
            </div>
            {user.dietaryRestrictions && (
              <div className="stat-item">
                <span className="stat-label">Restrictions</span>
                <span className="stat-value">{user.dietaryRestrictions}</span>
              </div>
            )}
          </div>
        </div>

        {/* Workout Plan Card */}
        <div className="dash-card">
          <h3>Training Program</h3>
          {program ? (
            <div className="program-preview">
              <p className="program-preview-title"><strong>{program.name}</strong></p>
              <p className="program-preview-days">{program.days ? program.days.length : 0} scheduled days</p>
              <Link to="/workout" className="dash-action-btn">
                View & Log Workout →
              </Link>
            </div>
          ) : (
            <div className="program-preview">
              <p className="placeholder-text">No active program generated yet.</p>
              <Link to="/workout" className="dash-action-btn">
                ⚡ Generate AI Plan →
              </Link>
            </div>
          )}
        </div>

        {/* AI Coach Card */}
        <div className="dash-card">
          <h3>AI Coach</h3>
          <p className="placeholder-text">Ask Arc for science-grounded advice based on your workouts and stats.</p>
          <Link to="/coach" className="dash-action-btn">
            Chat with Arc Coach →
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
