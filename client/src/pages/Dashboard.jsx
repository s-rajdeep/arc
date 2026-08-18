import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import { checkHealth, getUserById } from '../services/api';
import './Dashboard.css';

/**
 * Dashboard — Day 2
 *
 * Displays dynamic user data from the API.
 * Workout and AI sections remain placeholders for future days.
 */
const Dashboard = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState('Checking...');
  const [user, setUser] = useState(null);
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

    // Load user profile
    const userId = localStorage.getItem('arc_user_id');
    if (userId) {
      try {
        const userData = await getUserById(userId);
        setUser(userData);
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
          <p className="dashboard-subtitle">Here's your fitness overview</p>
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
              <p className="placeholder-text">No stats recorded yet. <a href="/profile">Update your profile</a>.</p>
            )}
          </div>
        </div>

        {/* Current Goal */}
        <div className="dash-card">
          <h3>Current Goal</h3>
          <div className="goal-display">
            <span className="goal-badge">{user.goal || 'Not set'}</span>
          </div>
        </div>

        {/* Training Info */}
        <div className="dash-card">
          <h3>Training</h3>
          <div className="stat-list">
            <div className="stat-item">
              <span className="stat-label">Experience</span>
              <span className="stat-value">{user.experience || 'Not set'}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Days/Week</span>
              <span className="stat-value">{user.daysPerWeek || '—'}</span>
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

        {/* Placeholder: Today's Workout */}
        <div className="dash-card placeholder-card">
          <h3>Today's Workout</h3>
          <p className="placeholder-text">Workout tracking coming soon.</p>
        </div>

        {/* Placeholder: AI Coach */}
        <div className="dash-card placeholder-card">
          <h3>AI Coach</h3>
          <p className="placeholder-text">AI coaching coming soon.</p>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
