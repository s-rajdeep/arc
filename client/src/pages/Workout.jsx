import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentWorkout, generateWorkoutProgram, logWorkoutSession, getUserById } from '../services/api';
import './Workout.css';

/**
 * Workout Page — Day 5
 * 
 * Features:
 * 1. Overview of active AI-generated weekly workout program (days, exercises, planned sets/reps/rest).
 * 2. Ability to trigger AI workout generation using user profile & RAG evidence.
 * 3. Interactive live workout session mode (actual weight & rep logger per set).
 * 4. Persists completed workout sessions to MongoDB.
 */

const Workout = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [program, setProgram] = useState(null);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Active workout session tracking
  const [activeSession, setActiveSession] = useState(null); // null or { dayName, exercises: [...], startTime: Date, durationMinutes: number }
  const [sessionDuration, setSessionDuration] = useState(0);
  const [submittingSession, setSubmittingSession] = useState(false);

  useEffect(() => {
    loadUserAndProgram();
  }, []);

  // Timer for active workout session
  useEffect(() => {
    let interval = null;
    if (activeSession) {
      interval = setInterval(() => {
        setSessionDuration(prev => prev + 1);
      }, 1000);
    } else {
      setSessionDuration(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [activeSession]);

  const loadUserAndProgram = async () => {
    const userId = localStorage.getItem('arc_user_id');
    if (!userId) {
      setLoading(false);
      return;
    }

    try {
      const userData = await getUserById(userId);
      setUser(userData);

      const res = await getCurrentWorkout(userId);
      if (res && res.program) {
        setProgram(res.program);
      }
    } catch (err) {
      console.error('Error loading workout data:', err);
      setError(err.message || 'Failed to load workout program.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateProgram = async () => {
    if (!user) {
      navigate('/profile');
      return;
    }

    setGenerating(true);
    setError('');
    setSuccessMessage('');

    try {
      const res = await generateWorkoutProgram(user._id);
      if (res && res.program) {
        setProgram(res.program);
        setSelectedDayIndex(0);
        setSuccessMessage('Your personalized AI workout program is ready!');
      }
    } catch (err) {
      console.error('Failed to generate program:', err);
      setError(err.message || 'Could not generate workout program. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  // Start active workout session for the selected day
  const handleStartWorkout = (day) => {
    if (!day || !day.exercises) return;

    // Initialize session exercises with default sets matching the planned targets
    const sessionExercises = day.exercises.map(ex => {
      const targetSetsCount = ex.sets || 3;
      const initialSets = [];
      for (let s = 1; s <= targetSetsCount; s++) {
        initialSets.push({
          setNumber: s,
          weight: '',
          reps: '',
          completed: false
        });
      }

      return {
        exerciseName: ex.name,
        targetSets: ex.sets,
        targetReps: ex.targetReps,
        restSeconds: ex.restSeconds,
        notes: ex.notes,
        sets: initialSets
      };
    });

    setActiveSession({
      dayNumber: day.dayNumber,
      dayName: day.name,
      exercises: sessionExercises,
      startTime: new Date()
    });

    setSuccessMessage('');
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateSet = (exerciseIndex, setIndex, field, value) => {
    if (!activeSession) return;

    const updatedExercises = [...activeSession.exercises];
    const currentSets = [...updatedExercises[exerciseIndex].sets];
    
    currentSets[setIndex] = {
      ...currentSets[setIndex],
      [field]: value
    };

    // Auto-mark completed if both weight and reps are populated and valid
    if (field === 'weight' || field === 'reps') {
      const weightVal = field === 'weight' ? value : currentSets[setIndex].weight;
      const repsVal = field === 'reps' ? value : currentSets[setIndex].reps;
      if (weightVal !== '' && repsVal !== '' && !isNaN(Number(weightVal)) && !isNaN(Number(repsVal))) {
        currentSets[setIndex].completed = true;
      }
    }

    updatedExercises[exerciseIndex].sets = currentSets;
    setActiveSession({
      ...activeSession,
      exercises: updatedExercises
    });
  };

  const handleAddSet = (exerciseIndex) => {
    if (!activeSession) return;
    const updatedExercises = [...activeSession.exercises];
    const currentSets = updatedExercises[exerciseIndex].sets;
    const lastSet = currentSets[currentSets.length - 1];

    currentSets.push({
      setNumber: currentSets.length + 1,
      weight: lastSet ? lastSet.weight : '',
      reps: lastSet ? lastSet.reps : '',
      completed: false
    });

    setActiveSession({
      ...activeSession,
      exercises: updatedExercises
    });
  };

  const handleRemoveSet = (exerciseIndex, setIndex) => {
    if (!activeSession) return;
    const updatedExercises = [...activeSession.exercises];
    if (updatedExercises[exerciseIndex].sets.length <= 1) return;

    updatedExercises[exerciseIndex].sets = updatedExercises[exerciseIndex].sets
      .filter((_, idx) => idx !== setIndex)
      .map((set, idx) => ({ ...set, setNumber: idx + 1 }));

    setActiveSession({
      ...activeSession,
      exercises: updatedExercises
    });
  };

  const handleFinishWorkout = async () => {
    if (!activeSession || !user) return;

    setSubmittingSession(true);
    setError('');

    try {
      // Build payload ensuring only exercises with valid sets are submitted
      const payloadExercises = activeSession.exercises.map(ex => {
        const validSets = ex.sets
          .filter(s => s.weight !== '' && s.reps !== '' && !isNaN(Number(s.weight)) && !isNaN(Number(s.reps)))
          .map((s, idx) => ({
            setNumber: idx + 1,
            weight: Number(s.weight),
            reps: Number(s.reps),
            completed: s.completed !== false
          }));

        // If user logged nothing for this exercise, supply a 0/0 fallback set so validation passes
        const setsToSubmit = validSets.length > 0 ? validSets : [{
          setNumber: 1,
          weight: 0,
          reps: 0,
          completed: false
        }];

        return {
          exerciseName: ex.exerciseName,
          sets: setsToSubmit,
          notes: ex.notes || ''
        };
      });

      const durationMinutes = Math.max(1, Math.round(sessionDuration / 60));

      await logWorkoutSession({
        userId: user._id,
        workoutProgramId: program ? program._id : null,
        workoutDayName: activeSession.dayName,
        date: new Date(),
        durationMinutes,
        exercises: payloadExercises
      });

      setActiveSession(null);
      setSuccessMessage(`Great workout! Logged ${payloadExercises.length} exercises (${durationMinutes} min). Check your Progress page!`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Failed to log workout session:', err);
      setError(err.message || 'Failed to save workout session. Please try again.');
    } finally {
      setSubmittingSession(false);
    }
  };

  const handleCancelWorkout = () => {
    if (window.confirm('Are you sure you want to cancel this active workout session? Unsaved sets will be lost.')) {
      setActiveSession(null);
    }
  };

  const formatTimer = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="workout-container">
        <div className="workout-loading">Loading workout routines...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="workout-container">
        <div className="no-profile-card">
          <h2>Create Profile to Unlock Workouts</h2>
          <p>Arc builds evidence-grounded, personalized workout routines based on your training experience, frequency, equipment, and goals.</p>
          <button className="primary-btn" onClick={() => navigate('/profile')}>
            Set Up Profile
          </button>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // ACTIVE WORKOUT SESSION VIEW
  // ----------------------------------------------------
  if (activeSession) {
    return (
      <div className="workout-container">
        <div className="active-session-header">
          <div className="active-session-info">
            <span className="live-pill">● LIVE WORKOUT</span>
            <h2>{activeSession.dayName}</h2>
            <div className="timer-badge">⏱ {formatTimer(sessionDuration)}</div>
          </div>
          <div className="active-session-actions">
            <button className="cancel-btn" onClick={handleCancelWorkout}>
              Discard
            </button>
            <button
              className="finish-btn"
              onClick={handleFinishWorkout}
              disabled={submittingSession}
            >
              {submittingSession ? 'Saving...' : '✓ Finish Workout'}
            </button>
          </div>
        </div>

        {error && <div className="workout-banner error">{error}</div>}

        <div className="session-exercise-list">
          {activeSession.exercises.map((ex, exIndex) => (
            <div key={exIndex} className="session-exercise-card">
              <div className="session-exercise-header">
                <div>
                  <h3>{ex.exerciseName}</h3>
                  <p className="exercise-target-sub">
                    Target: {ex.targetSets} sets × {ex.targetReps} reps • Rest: {ex.restSeconds}s
                  </p>
                </div>
                {ex.notes && <span className="exercise-cue">💡 {ex.notes}</span>}
              </div>

              <div className="sets-table-wrapper">
                <table className="sets-table">
                  <thead>
                    <tr>
                      <th>Set</th>
                      <th>Weight (kg)</th>
                      <th>Reps</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {ex.sets.map((set, setIndex) => (
                      <tr key={setIndex} className={set.completed ? 'set-row completed' : 'set-row'}>
                        <td className="set-num-cell">Set {set.setNumber}</td>
                        <td>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            placeholder="kg"
                            value={set.weight}
                            onChange={(e) => handleUpdateSet(exIndex, setIndex, 'weight', e.target.value)}
                            className="set-input"
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            placeholder="reps"
                            value={set.reps}
                            onChange={(e) => handleUpdateSet(exIndex, setIndex, 'reps', e.target.value)}
                            className="set-input"
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            className={set.completed ? 'check-set-btn done' : 'check-set-btn'}
                            onClick={() => handleUpdateSet(exIndex, setIndex, 'completed', !set.completed)}
                          >
                            {set.completed ? '✓ Done' : '○ Pending'}
                          </button>
                        </td>
                        <td>
                          {ex.sets.length > 1 && (
                            <button
                              type="button"
                              className="remove-set-btn"
                              onClick={() => handleRemoveSet(exIndex, setIndex)}
                              title="Remove set"
                            >
                              ✕
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="add-set-bar">
                  <button
                    type="button"
                    className="add-set-btn"
                    onClick={() => handleAddSet(exIndex)}
                  >
                    + Add Set
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="bottom-finish-bar">
          <button
            className="finish-btn large"
            onClick={handleFinishWorkout}
            disabled={submittingSession}
          >
            {submittingSession ? 'Saving Session...' : '✓ Finish & Log Workout'}
          </button>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // WORKOUT PROGRAM OVERVIEW VIEW
  // ----------------------------------------------------
  const currentDay = program && program.days && program.days[selectedDayIndex]
    ? program.days[selectedDayIndex]
    : null;

  return (
    <div className="workout-container">
      <div className="workout-header">
        <div>
          <h1>Arc Workout</h1>
          <p className="workout-subtitle">
            Personalized, science-backed training plans grounded in your profile and goals.
          </p>
        </div>

        <div className="header-actions">
          <button
            className="generate-btn"
            onClick={handleGenerateProgram}
            disabled={generating}
          >
            {generating ? '✨ Generating with AI...' : program ? '⚡ Regenerate Plan' : '✨ Generate AI Plan'}
          </button>
        </div>
      </div>

      {successMessage && <div className="workout-banner success">{successMessage}</div>}
      {error && <div className="workout-banner error">{error}</div>}

      {!program ? (
        <div className="empty-program-card">
          <div className="empty-icon">🏋️‍♂️</div>
          <h2>No Workout Program Generated Yet</h2>
          <p>
            Arc will design a complete weekly routine tailored to your goal (<strong>{user.goal}</strong>),
            experience level (<strong>{user.experience}</strong>), and schedule (<strong>{user.daysPerWeek} days/week</strong>).
          </p>
          <button
            className="primary-btn generate-large"
            onClick={handleGenerateProgram}
            disabled={generating}
          >
            {generating ? 'Designing Your Program...' : '⚡ Generate My AI Workout Program'}
          </button>
        </div>
      ) : (
        <div className="program-display">
          {/* Program Meta Banner */}
          <div className="program-meta-card">
            <div className="meta-left">
              <h2>{program.name}</h2>
              <div className="meta-pills">
                <span className="pill">🎯 {program.goal}</span>
                <span className="pill">📅 {program.daysPerWeek} Days / Week</span>
                <span className="pill">💪 {program.experience || user.experience}</span>
              </div>
            </div>
            {currentDay && (
              <div className="meta-right">
                <button
                  className="start-workout-btn"
                  onClick={() => handleStartWorkout(currentDay)}
                >
                  ▶ Start Workout: {currentDay.name.split('—')[1] || currentDay.name}
                </button>
              </div>
            )}
          </div>

          {/* Day Selection Tabs */}
          <div className="day-tabs">
            {program.days.map((day, idx) => (
              <button
                key={idx}
                className={selectedDayIndex === idx ? 'day-tab active' : 'day-tab'}
                onClick={() => setSelectedDayIndex(idx)}
              >
                <span className="tab-day-num">Day {day.dayNumber || (idx + 1)}</span>
                <span className="tab-day-name">{day.name.split('—')[1] || day.name}</span>
              </button>
            ))}
          </div>

          {/* Selected Day Exercise List */}
          {currentDay && (
            <div className="day-details-card">
              <div className="day-title-bar">
                <div>
                  <h3>{currentDay.name}</h3>
                  <p className="day-summary">{currentDay.exercises.length} exercises programmed</p>
                </div>
                <button
                  className="start-workout-btn"
                  onClick={() => handleStartWorkout(currentDay)}
                >
                  ▶ Start This Workout
                </button>
              </div>

              <div className="exercise-cards-grid">
                {currentDay.exercises.map((exercise, idx) => (
                  <div key={idx} className="exercise-card">
                    <div className="exercise-card-header">
                      <span className="exercise-index">#{idx + 1}</span>
                      <h4 className="exercise-name">{exercise.name}</h4>
                    </div>

                    <div className="exercise-specs">
                      <div className="spec-item">
                        <span className="spec-label">Sets</span>
                        <span className="spec-val">{exercise.sets}</span>
                      </div>
                      <div className="spec-item">
                        <span className="spec-label">Target Reps</span>
                        <span className="spec-val">{exercise.targetReps}</span>
                      </div>
                      <div className="spec-item">
                        <span className="spec-label">Rest</span>
                        <span className="spec-val">{exercise.restSeconds} sec</span>
                      </div>
                    </div>

                    {exercise.notes && (
                      <div className="exercise-notes-box">
                        <span className="notes-icon">💡</span>
                        <span className="notes-text">{exercise.notes}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Workout;
