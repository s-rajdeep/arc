import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import { checkHealth, getUserById, getCurrentWorkout, getProgressSummary } from '../services/api';
import './Dashboard.css';

/**
 * Dashboard — Day 6 Polished Home Base
 *
 * Central command center summarizing real user profile stats, active workout routine,
 * weekly training consistency, quick AI Coach access, and progress highlights.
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
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    // Check backend health
    try {
      await checkHealth();
      setStatus('Connected');
    } catch (err) {
      setStatus('Disconnected');
    }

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
        setError('Unable to load your profile data.');
        localStorage.removeItem('arc_user_id');
      }
    }

    setLoading(false);
  };

  const getGreeting = (name) => {
    const hour = new Date().getHours();
    let timeGreeting = 'Good evening';
    if (hour < 12) timeGreeting = 'Good morning';
    else if (hour < 18) timeGreeting = 'Good afternoon';
    return `${timeGreeting}, ${name}`;
  };

  if (loading) {
    return (
      <div className="dashboard-container">
        <div className="dashboard-skeleton">
          <div className="skeleton-header"></div>
          <div className="skeleton-grid">
            <div className="skeleton-card"></div>
            <div className="skeleton-card"></div>
            <div className="skeleton-card"></div>
            <div className="skeleton-card"></div>
          </div>
        </div>
      </div>
    );
  }

  // No Profile State
  if (!user) {
    return (
      <div className="dashboard-container">
        <div className="dashboard-header">
          <div>
            <h1>Arc Command Center</h1>
            <p className="dashboard-subtitle">Personalized AI fitness and nutrition intelligence</p>
          </div>
          <StatusBadge status={status} />
        </div>

        <div className="no-profile-hero">
          <div className="hero-badge">⚡ GET STARTED WITH ARC</div>
          <h2>Welcome to Your Personal AI Coach</h2>
          <p>
            Complete your fitness profile to generate personalized workout routines,
            tailored nutrition targets, and evidence-grounded AI coaching.
          </p>
          <button className="primary-action-btn" onClick={() => navigate('/profile')}>
            Set Up Fitness Profile →
          </button>
        </div>
      </div>
    );
  }

  const workoutsThisWeek = progress?.stats?.workoutsThisWeek || 0;
  const targetDays = user.daysPerWeek || 3;
  const consistencyPercent = Math.min(100, Math.round((workoutsThisWeek / targetDays) * 100));
  const currentWeight = progress?.weight?.current || user.weight;
  const weightDelta = progress?.weight?.delta;
  const nextWorkoutDay = program?.days?.[0];

  return (
    <div className="dashboard-container">
      {/* Top Header */}
      <div className="dashboard-header">
        <div>
          <h1 className="greeting-title">{getGreeting(user.name)}</h1>
          <p className="dashboard-subtitle">
            Goal: <strong className="highlight-text">{user.goal || 'General Fitness'}</strong> • {user.experience || 'Beginner'} Level • {user.daysPerWeek || 3} Days/Week Target
          </p>
        </div>
        <div className="header-meta">
          <StatusBadge status={status} />
        </div>
      </div>

      {error && <div className="dashboard-error-banner">{error}</div>}

      {/* Primary Stats Ribbon */}
      <div className="stats-ribbon">
        {/* Weight Stat */}
        <div className="ribbon-card">
          <div className="ribbon-icon-box">⚖️</div>
          <div className="ribbon-content">
            <span className="ribbon-label">Current Weight</span>
            <div className="ribbon-value-row">
              <span className="ribbon-value">{currentWeight ? `${currentWeight} kg` : '—'}</span>
              {weightDelta !== undefined && weightDelta !== 0 && (
                <span className={`delta-pill ${weightDelta > 0 ? 'gain' : 'loss'}`}>
                  {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg
                </span>
              )}
            </div>
          </div>
          <Link to="/progress" className="ribbon-link" title="Update Weight">+</Link>
        </div>

        {/* Weekly Consistency */}
        <div className="ribbon-card">
          <div className="ribbon-icon-box">📅</div>
          <div className="ribbon-content">
            <span className="ribbon-label">Weekly Consistency</span>
            <div className="ribbon-value-row">
              <span className="ribbon-value">{workoutsThisWeek} / {targetDays}</span>
              <span className="ribbon-subtext">Workouts</span>
            </div>
            <div className="ribbon-progress-track">
              <div className="ribbon-progress-bar" style={{ width: `${consistencyPercent}%` }}></div>
            </div>
          </div>
        </div>

        {/* Total Sessions */}
        <div className="ribbon-card">
          <div className="ribbon-icon-box">🏆</div>
          <div className="ribbon-content">
            <span className="ribbon-label">Total Workouts</span>
            <div className="ribbon-value-row">
              <span className="ribbon-value">{progress?.stats?.totalWorkouts || 0}</span>
              <span className="ribbon-subtext">Sessions Logged</span>
            </div>
          </div>
        </div>

        {/* AI RAG Status */}
        <div className="ribbon-card">
          <div className="ribbon-icon-box">🤖</div>
          <div className="ribbon-content">
            <span className="ribbon-label">Arc AI Coach</span>
            <div className="ribbon-value-row">
              <span className="ribbon-value status-online">RAG Ready</span>
            </div>
            <span className="ribbon-subtext">38 Knowledge Chunks</span>
          </div>
          <Link to="/coach" className="ribbon-link" title="Chat with Coach">→</Link>
        </div>
      </div>

      {/* Main Command Center Grid */}
      <div className="dashboard-main-grid">
        {/* Left Column: Today's Workout Hero */}
        <div className="dash-hero-card">
          <div className="hero-card-header">
            <div className="hero-badge-tag">🏋️ TRAINING PROGRAM</div>
            {program && <span className="program-status-pill">Active</span>}
          </div>

          {program ? (
            <div className="hero-workout-content">
              <h2 className="workout-plan-title">{program.name}</h2>
              <p className="workout-plan-meta">
                {program.days ? program.days.length : 0} Days Scheduled • {program.experience || user.experience} • {program.goal}
              </p>

              {nextWorkoutDay && (
                <div className="next-workout-preview">
                  <div className="preview-day-header">
                    <span className="preview-label">Next Workout:</span>
                    <span className="preview-day-name">{nextWorkoutDay.name}</span>
                  </div>
                  <div className="preview-exercises-pills">
                    {(nextWorkoutDay.exercises || []).slice(0, 3).map((ex, idx) => (
                      <span key={idx} className="preview-exercise-pill">
                        {ex.name} ({ex.sets} × {ex.targetReps})
                      </span>
                    ))}
                    {(nextWorkoutDay.exercises || []).length > 3 && (
                      <span className="preview-exercise-more">
                        +{(nextWorkoutDay.exercises.length - 3)} more
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="hero-actions-row">
                <button
                  className="start-workout-btn primary"
                  onClick={() => navigate('/workout')}
                >
                  ▶ Start Today's Workout
                </button>
                <Link to="/workout" className="secondary-outline-btn">
                  View Full Schedule
                </Link>
              </div>
            </div>
          ) : (
            <div className="hero-empty-workout">
              <h3>No Workout Program Generated Yet</h3>
              <p>
                Arc can design a science-backed weekly routine tailored specifically to your goal (<strong>{user.goal}</strong>) and schedule.
              </p>
              <button
                className="start-workout-btn primary"
                onClick={() => navigate('/workout')}
              >
                ⚡ Generate AI Workout Routine →
              </button>
            </div>
          )}
        </div>

        {/* Right Column: AI Coach Quick Hub */}
        <div className="dash-coach-card">
          <div className="hero-card-header">
            <div className="hero-badge-tag">🤖 ARC AI COACH</div>
            <span className="coach-pill-mini">Evidence Grounded</span>
          </div>

          <div className="coach-card-body">
            <h3>Ask Arc Coach</h3>
            <p className="coach-intro-text">
              Arc personalizes answers based on your profile ({user.weight ? `${user.weight}kg, ` : ''}{user.goal}) and logged performance.
            </p>

            <div className="quick-coach-prompts">
              <button 
                className="coach-prompt-btn"
                onClick={() => navigate('/coach')}
              >
                <span className="prompt-spark">✨</span>
                <span>"What should I focus on in today's workout?"</span>
              </button>

              <button 
                className="coach-prompt-btn"
                onClick={() => navigate('/coach')}
              >
                <span className="prompt-spark">✨</span>
                <span>"Should I increase my weight on incline bench?"</span>
              </button>

              <button 
                className="coach-prompt-btn"
                onClick={() => navigate('/coach')}
              >
                <span className="prompt-spark">✨</span>
                <span>"How much protein should I aim for daily?"</span>
              </button>
            </div>

            <Link to="/coach" className="open-coach-full-btn">
              Open Full AI Coach Chat →
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom Row: Profile & Quick Info */}
      <div className="dashboard-bottom-grid">
        {/* User Profile Snapshot */}
        <div className="dash-sub-card">
          <div className="sub-card-header">
            <h4>Profile Snapshot</h4>
            <Link to="/profile" className="edit-link">Edit Profile ↗</Link>
          </div>
          <div className="profile-stats-table">
            <div className="stat-row">
              <span className="row-label">Age / Height</span>
              <span className="row-val">
                {user.age ? `${user.age} yrs` : '—'} • {user.height ? `${user.height} cm` : '—'}
              </span>
            </div>
            <div className="stat-row">
              <span className="row-label">Equipment</span>
              <span className="row-val">
                {user.equipment && user.equipment.length > 0 ? user.equipment.join(', ') : 'Standard Gym'}
              </span>
            </div>
            <div className="stat-row">
              <span className="row-label">Diet Preference</span>
              <span className="row-val">{user.diet || 'No Preference'}</span>
            </div>
          </div>
        </div>

        {/* Recent Performance Snapshot */}
        <div className="dash-sub-card">
          <div className="sub-card-header">
            <h4>Recent Activity</h4>
            <Link to="/progress" className="edit-link">View Progress ↗</Link>
          </div>
          {progress?.recentSessions && progress.recentSessions.length > 0 ? (
            <div className="recent-mini-sessions">
              {progress.recentSessions.slice(0, 2).map((s, idx) => (
                <div key={idx} className="mini-session-item">
                  <div className="mini-session-title">
                    <strong>{s.dayName}</strong>
                    <span className="mini-date">{new Date(s.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                  </div>
                  <div className="mini-meta">
                    ⏱ {s.durationMinutes || 45} mins • {s.exerciseCount} exercises logged
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-sub-card">
              <p>No workout sessions logged yet. Complete a workout to see performance analytics.</p>
              <Link to="/workout" className="action-text-btn">+ Start a Workout</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;

