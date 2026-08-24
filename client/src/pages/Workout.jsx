import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  getCurrentWorkout,
  generateWorkoutProgram,
  getWorkoutCandidates,
  selectWorkoutCandidate,
  logWorkoutSession,
  getUserById,
  getExercises
} from '../services/api';
import { useToast } from '../context/ToastContext';
import './Workout.css';

/**
 * Workout Page — Active Programs & Personal Workouts
 */
const Workout = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [program, setProgram] = useState(null);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Mode: 'program' | 'personal'
  const [activeTab, setActiveTab] = useState('program');

  // Candidate Selection State (3 Options)
  const [candidates, setCandidates] = useState([]);
  const [selectedCandidateIdx, setSelectedCandidateIdx] = useState(0);
  const [candidateDayIdx, setCandidateDayIdx] = useState(0);
  const [showCandidateModal, setShowCandidateModal] = useState(false);
  const [selectingCandidate, setSelectingCandidate] = useState(false);

  // Personal Workout Builder State
  const [personalWorkout, setPersonalWorkout] = useState({
    name: 'Personal Workout',
    exercises: []
  });

  // Exercise catalog for picker
  const [exerciseCatalog, setExerciseCatalog] = useState([]);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerCategory, setPickerCategory] = useState('All');

  // Live active session state
  const [activeSession, setActiveSession] = useState(null);
  const [sessionDuration, setSessionDuration] = useState(0);
  const [submittingSession, setSubmittingSession] = useState(false);

  useEffect(() => {
    loadUserAndProgram();
  }, []);

  // Timer for active session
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
      const [userData, workoutRes, exRes] = await Promise.all([
        getUserById(userId),
        getCurrentWorkout(userId).catch(() => null),
        getExercises().catch(() => ({ exercises: [] }))
      ]);

      setUser(userData);
      if (workoutRes && workoutRes.program) {
        setProgram(workoutRes.program);
      }
      if (exRes && exRes.exercises) {
        setExerciseCatalog(exRes.exercises);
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
    toast.info('Generating tailored workout candidates...');

    try {
      const res = await getWorkoutCandidates(user._id, Date.now());
      if (res && res.candidates && res.candidates.length > 0) {
        setCandidates(res.candidates);
        setSelectedCandidateIdx(0);
        setCandidateDayIdx(0);
        setShowCandidateModal(true);
        toast.success('Generated 3 candidate routines. Choose your preferred focus.');
      } else {
        // Fallback to direct generation if needed
        const genRes = await generateWorkoutProgram(user._id);
        if (genRes && genRes.program) {
          setProgram(genRes.program);
          setSelectedDayIndex(0);
          setSuccessMessage('Your workout routine has been generated.');
          toast.success('Workout routine activated successfully.');
        }
      }
    } catch (err) {
      console.error('Failed to generate program:', err);
      const errMsg = err.message || 'Could not generate workout program. Please try again.';
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setGenerating(false);
    }
  };

  const handleConfirmSelectedCandidate = async () => {
    if (!user || !candidates[selectedCandidateIdx]) return;

    const chosenOption = candidates[selectedCandidateIdx];
    setSelectingCandidate(true);

    try {
      const res = await selectWorkoutCandidate(user._id, chosenOption.program);
      if (res && res.program) {
        setProgram(res.program);
        setSelectedDayIndex(0);
        setShowCandidateModal(false);
        const succMsg = `"${res.program.name}" is now your active workout program.`;
        setSuccessMessage(succMsg);
        toast.success(succMsg);
      }
    } catch (err) {
      console.error('Failed to select workout program:', err);
      toast.error('Failed to activate chosen workout program: ' + err.message);
    } finally {
      setSelectingCandidate(false);
    }
  };

  // Start active workout from Program Day
  const handleStartProgramWorkout = (day) => {
    if (!day || !day.exercises) return;

    const sessionExercises = day.exercises.map(ex => {
      const count = Math.max(1, ex.sets || 3);
      const initialSets = [];
      for (let s = 1; s <= count; s++) {
        initialSets.push({ setNumber: s, weight: '', reps: '', completed: false });
      }

      return {
        exerciseName: ex.name || ex.exerciseName,
        targetSets: ex.sets,
        targetReps: ex.targetReps,
        restSeconds: ex.restSeconds || 90,
        notes: ex.notes || '',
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

  // Start active workout from Personal Workout
  const handleStartPersonalWorkout = () => {
    if (!personalWorkout.exercises || personalWorkout.exercises.length === 0) {
      toast.error('Add at least one exercise to your personal workout.');
      return;
    }

    const sessionExercises = personalWorkout.exercises.map(ex => {
      const count = Math.max(1, ex.targetSets || 3);
      const initialSets = [];
      for (let s = 1; s <= count; s++) {
        initialSets.push({ setNumber: s, weight: '', reps: '', completed: false });
      }

      return {
        exerciseName: ex.exerciseName,
        targetSets: ex.targetSets,
        targetReps: ex.targetReps,
        restSeconds: ex.restSeconds || 90,
        notes: ex.notes || '',
        sets: initialSets
      };
    });

    setActiveSession({
      dayNumber: 1,
      dayName: personalWorkout.name || 'Personal Workout',
      exercises: sessionExercises,
      startTime: new Date()
    });

    setSuccessMessage('');
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Personal builder operations
  const handleAddExerciseToPersonal = (exerciseName) => {
    setPersonalWorkout(prev => ({
      ...prev,
      exercises: [
        ...prev.exercises,
        {
          exerciseName,
          targetSets: 3,
          targetReps: '8-12',
          restSeconds: 90,
          notes: ''
        }
      ]
    }));
    setIsPickerOpen(false);
    toast.info(`Added ${exerciseName}`);
  };

  const handleRemovePersonalExercise = (index) => {
    setPersonalWorkout(prev => ({
      ...prev,
      exercises: prev.exercises.filter((_, idx) => idx !== index)
    }));
  };

  const handleMovePersonalExercise = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= personalWorkout.exercises.length) return;
    const updated = [...personalWorkout.exercises];
    const temp = updated[index];
    updated[index] = updated[targetIndex];
    updated[targetIndex] = temp;
    setPersonalWorkout(prev => ({ ...prev, exercises: updated }));
  };

  const handleUpdatePersonalExerciseField = (index, field, value) => {
    const updated = [...personalWorkout.exercises];
    updated[index] = { ...updated[index], [field]: value };
    setPersonalWorkout(prev => ({ ...prev, exercises: updated }));
  };

  // Live session update methods
  const handleUpdateSet = (exerciseIndex, setIndex, field, value) => {
    if (!activeSession) return;

    const updatedExercises = [...activeSession.exercises];
    const currentSets = [...updatedExercises[exerciseIndex].sets];
    
    currentSets[setIndex] = {
      ...currentSets[setIndex],
      [field]: value
    };

    if (field === 'weight' || field === 'reps') {
      const weightVal = field === 'weight' ? value : currentSets[setIndex].weight;
      const repsVal = field === 'reps' ? value : currentSets[setIndex].reps;
      if (weightVal !== '' && repsVal !== '' && !isNaN(Number(weightVal)) && !isNaN(Number(repsVal)) && Number(weightVal) >= 0 && Number(repsVal) > 0) {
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
    const currentSets = [...updatedExercises[exerciseIndex].sets];
    const lastSet = currentSets[currentSets.length - 1];

    currentSets.push({
      setNumber: currentSets.length + 1,
      weight: lastSet ? lastSet.weight : '',
      reps: lastSet ? lastSet.reps : '',
      completed: false
    });

    updatedExercises[exerciseIndex].sets = currentSets;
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
    setError('');

    let hasAtLeastOneLoggedSet = false;
    const payloadExercises = [];

    for (let eIdx = 0; eIdx < activeSession.exercises.length; eIdx++) {
      const ex = activeSession.exercises[eIdx];
      const validSets = [];

      for (let sIdx = 0; sIdx < ex.sets.length; sIdx++) {
        const s = ex.sets[sIdx];
        if (s.weight !== '' || s.reps !== '') {
          const numWeight = Number(s.weight);
          const numReps = Number(s.reps);

          if (isNaN(numWeight) || numWeight < 0) {
            setError(`Invalid weight for Set ${s.setNumber} on "${ex.exerciseName}".`);
            return;
          }
          if (isNaN(numReps) || numReps <= 0) {
            setError(`Invalid reps for Set ${s.setNumber} on "${ex.exerciseName}".`);
            return;
          }

          validSets.push({
            setNumber: validSets.length + 1,
            weight: numWeight,
            reps: Math.round(numReps),
            completed: s.completed !== false
          });
          hasAtLeastOneLoggedSet = true;
        }
      }

      const setsToSubmit = validSets.length > 0 ? validSets : [{
        setNumber: 1,
        weight: 0,
        reps: 0,
        completed: false
      }];

      payloadExercises.push({
        exerciseName: ex.exerciseName,
        sets: setsToSubmit,
        notes: ex.notes || ''
      });
    }

    if (!hasAtLeastOneLoggedSet) {
      if (!window.confirm('No weights and reps were logged. Do you still want to complete and save this workout session?')) {
        return;
      }
    }

    setSubmittingSession(true);

    try {
      const durationMinutes = Math.max(1, Math.round(sessionDuration / 60));

      const res = await logWorkoutSession({
        userId: user._id,
        workoutProgramId: program ? program._id : null,
        workoutDayName: activeSession.dayName,
        date: new Date(),
        durationMinutes,
        exercises: payloadExercises
      });

      setActiveSession(null);
      let prNote = '';
      if (res.newPRs && res.newPRs.length > 0) {
        prNote = ` (${res.newPRs.length} new PR achieved!)`;
      }
      const successTxt = `Workout saved (${durationMinutes} min, ${payloadExercises.length} exercises).${prNote}`;
      setSuccessMessage(successTxt);
      toast.success(successTxt);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Failed to log workout session:', err);
      const errMsg = err.message || 'Failed to save workout session.';
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setSubmittingSession(false);
    }
  };

  const handleCancelWorkout = () => {
    if (window.confirm('Discard active workout session? Unsaved sets will be lost.')) {
      setActiveSession(null);
    }
  };

  const formatTimer = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const filteredPickerExercises = exerciseCatalog.filter((ex) => {
    const matchCat = pickerCategory === 'All' || ex.category?.toLowerCase() === pickerCategory.toLowerCase();
    const matchSearch = !pickerSearch || ex.name.toLowerCase().includes(pickerSearch.toLowerCase()) || ex.primaryMuscles?.some(m => m.toLowerCase().includes(pickerSearch.toLowerCase()));
    return matchCat && matchSearch;
  });

  const categories = ['All', 'Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Full Body'];

  if (loading) {
    return (
      <div className="workout-container container">
        <div className="workout-loading">
          <div className="spinner"></div>
          <p>Loading workout data...</p>
        </div>
      </div>
    );
  }

  // ====================================================
  // LIVE WORKOUT SESSION VIEW
  // ====================================================
  if (activeSession) {
    return (
      <div className="workout-container container">
        <div className="active-session-header">
          <div className="active-session-info">
            <span className="live-status-pill">Active Session</span>
            <h2>{activeSession.dayName}</h2>
            <span className="timer-badge">{formatTimer(sessionDuration)}</span>
          </div>
          <div className="active-session-actions">
            <button className="btn btn-secondary" onClick={handleCancelWorkout}>
              Discard
            </button>
            <button
              className="btn btn-primary"
              onClick={handleFinishWorkout}
              disabled={submittingSession}
            >
              {submittingSession ? 'Saving...' : 'Complete Workout'}
            </button>
          </div>
        </div>

        {error && <div className="workout-banner error">{error}</div>}

        <div className="session-exercise-list">
          {activeSession.exercises.map((ex, exIndex) => (
            <div key={exIndex} className="session-exercise-card">
              <div className="session-exercise-header">
                <div>
                  <div className="exercise-title-row">
                    <span className="exercise-chip-idx">{exIndex + 1}</span>
                    <h3>{ex.exerciseName}</h3>
                  </div>
                  <p className="exercise-target-sub">
                    Target: {ex.targetSets} sets × {ex.targetReps} reps • Rest: {ex.restSeconds}s
                  </p>
                </div>
              </div>

              <div className="sets-table-wrapper">
                <div className="sets-table-header desktop-only">
                  <span className="col-set">Set</span>
                  <span className="col-weight">Weight (kg)</span>
                  <span className="col-reps">Reps</span>
                  <span className="col-status">Status</span>
                  <span className="col-action"></span>
                </div>

                <div className="sets-list-container">
                  {ex.sets.map((set, setIndex) => (
                    <div key={setIndex} className={set.completed ? 'set-row-item completed' : 'set-row-item'}>
                      <div className="set-cell-header-mobile">
                        <span className="set-num-badge">Set {set.setNumber}</span>
                        {ex.sets.length > 1 && (
                          <button
                            type="button"
                            className="remove-set-btn-inline"
                            onClick={() => handleRemoveSet(exIndex, setIndex)}
                            title="Remove set"
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      <div className="set-inputs-row">
                        <div className="set-input-group">
                          <label className="mobile-set-label">Weight (kg)</label>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            placeholder="kg"
                            value={set.weight}
                            onChange={(e) => handleUpdateSet(exIndex, setIndex, 'weight', e.target.value)}
                            className="set-input"
                          />
                        </div>

                        <div className="set-input-group">
                          <label className="mobile-set-label">Reps</label>
                          <input
                            type="number"
                            min="1"
                            placeholder="reps"
                            value={set.reps}
                            onChange={(e) => handleUpdateSet(exIndex, setIndex, 'reps', e.target.value)}
                            className="set-input"
                          />
                        </div>

                        <div className="set-btn-group">
                          <button
                            type="button"
                            className={set.completed ? 'check-set-btn done' : 'check-set-btn'}
                            onClick={() => handleUpdateSet(exIndex, setIndex, 'completed', !set.completed)}
                          >
                            {set.completed ? '✓ Completed' : 'Mark Done'}
                          </button>
                        </div>

                        <div className="set-remove-group desktop-only">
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
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="add-set-bar">
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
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
            className="btn btn-primary btn-large"
            onClick={handleFinishWorkout}
            disabled={submittingSession}
          >
            {submittingSession ? 'Saving...' : 'Finish & Save Workout'}
          </button>
        </div>
      </div>
    );
  }

  // ====================================================
  // WORKOUT DASHBOARD (ACTIVE PROGRAM & PERSONAL WORKOUT)
  // ====================================================
  const currentDay = program && program.days && program.days[selectedDayIndex]
    ? program.days[selectedDayIndex]
    : null;

  return (
    <div className="workout-container container">
      <div className="workout-header">
        <div>
          <h1>Workout</h1>
          <p className="workout-subtitle">
            Execute your structured active split or build a custom personal workout session.
          </p>
        </div>

        <div className="workout-mode-tabs">
          <button
            type="button"
            className={`mode-tab-btn ${activeTab === 'program' ? 'active' : ''}`}
            onClick={() => setActiveTab('program')}
          >
            Active Program
          </button>
          <button
            type="button"
            className={`mode-tab-btn ${activeTab === 'personal' ? 'active' : ''}`}
            onClick={() => setActiveTab('personal')}
          >
            Personal Workout
          </button>
        </div>
      </div>

      {successMessage && (
        <div className="workout-banner success">
          <span>{successMessage}</span>
          <Link to="/progress" className="banner-link">View Progress →</Link>
        </div>
      )}
      {error && <div className="workout-banner error">{error}</div>}

      {/* TAB 1: ACTIVE PROGRAM */}
      {activeTab === 'program' && (
        <div className="program-section">
          {!program ? (
            <div className="empty-program-card">
              <h2>No Program Generated</h2>
              <p>
                Arc can design a complete weekly routine tailored to your goal (<strong>{user?.goal || 'General Fitness'}</strong>) and schedule.
              </p>
              <button
                className="btn btn-primary"
                onClick={handleGenerateProgram}
                disabled={generating}
              >
                {generating ? 'Generating Program...' : 'Generate Workout Routine'}
              </button>
            </div>
          ) : (
            <div className="program-display">
              <div className="program-meta-card">
                <div className="meta-left">
                  <span className="badge-subtle">Active Program</span>
                  <h2>{program.name}</h2>
                  <div className="meta-pills">
                    <span className="pill">{program.goal}</span>
                    <span className="pill">{program.daysPerWeek || program.days?.length} Days / Week</span>
                    <span className="pill">{program.experience || user?.experience}</span>
                  </div>
                </div>

                <div className="meta-right">
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={handleGenerateProgram}
                    disabled={generating}
                  >
                    {generating ? 'Regenerating...' : 'Regenerate'}
                  </button>
                </div>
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

              {/* Selected Day Details */}
              {currentDay && (
                <div className="day-details-card">
                  <div className="day-title-bar">
                    <div>
                      <h3>{currentDay.name}</h3>
                      <p className="day-summary">{currentDay.exercises.length} exercises programmed</p>
                    </div>
                    <button
                      className="btn btn-primary"
                      onClick={() => handleStartProgramWorkout(currentDay)}
                      disabled={!currentDay.exercises || currentDay.exercises.length === 0}
                    >
                      Start Workout
                    </button>
                  </div>

                  {!currentDay.exercises || currentDay.exercises.length === 0 ? (
                    <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: 'var(--text-secondary, #94a3b8)' }}>
                      <p>No exercises added to this workout yet.</p>
                      <p style={{ fontSize: '0.85rem', marginTop: '0.25rem', color: 'var(--text-muted, #64748b)' }}>
                        Go to <Link to="/routines" style={{ color: 'var(--accent-blue, #3b82f6)', textDecoration: 'underline' }}>Routines</Link> to customize this split.
                      </p>
                    </div>
                  ) : (
                    <div className="exercise-cards-grid">
                      {currentDay.exercises.map((exercise, idx) => (
                        <div key={idx} className="exercise-card">
                          <div className="exercise-card-header">
                            <span className="exercise-index">{idx + 1}</span>
                            <h4 className="exercise-name">{exercise.name || exercise.exerciseName}</h4>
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
                              <span className="spec-val">{exercise.restSeconds}s</span>
                            </div>
                          </div>

                          {exercise.notes && (
                            <div className="exercise-notes-box">
                              <span className="notes-text">{exercise.notes}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PERSONAL WORKOUT (MANUAL BUILDER & START) */}
      {activeTab === 'personal' && (
        <div className="personal-workout-section">
          <div className="personal-builder-card">
            <div className="personal-builder-header">
              <div>
                <h2>Personal Workout Builder</h2>
                <p className="personal-subtext">Assemble an ad-hoc workout session and log your sets directly without altering your active split.</p>
              </div>

              <button
                className="btn btn-primary"
                onClick={handleStartPersonalWorkout}
                disabled={personalWorkout.exercises.length === 0}
              >
                Start This Workout
              </button>
            </div>

            <div className="form-group workout-title-input-group">
              <label>Workout Name</label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g. Upper Body Strength, Arm Pump"
                value={personalWorkout.name}
                onChange={(e) => setPersonalWorkout({ ...personalWorkout, name: e.target.value })}
              />
            </div>

            <div className="personal-exercises-list">
              <div className="personal-list-header">
                <h3>Exercises ({personalWorkout.exercises.length})</h3>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setIsPickerOpen(true);
                    setPickerSearch('');
                    setPickerCategory('All');
                  }}
                >
                  + Add Exercise
                </button>
              </div>

              {personalWorkout.exercises.length === 0 ? (
                <div className="personal-empty-notice" style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-secondary, #94a3b8)' }}>
                  <p>No exercises added yet.</p>
                  <p style={{ fontSize: '0.875rem', marginTop: '0.25rem' }}>Click <strong>+ Add Exercise</strong> to choose exercises from the catalog.</p>
                </div>
              ) : (
                personalWorkout.exercises.map((ex, eIdx) => (
                  <div key={eIdx} className="personal-exercise-item">
                    <div className="personal-reorder-group">
                      <button
                        type="button"
                        disabled={eIdx === 0}
                        onClick={() => handleMovePersonalExercise(eIdx, -1)}
                        title="Move Up"
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        disabled={eIdx === personalWorkout.exercises.length - 1}
                        onClick={() => handleMovePersonalExercise(eIdx, 1)}
                        title="Move Down"
                      >
                        ▼
                      </button>
                    </div>

                    <div className="personal-ex-info">
                      <span className="personal-ex-num">{eIdx + 1}.</span>
                      <span className="personal-ex-name">{ex.exerciseName}</span>
                    </div>

                    <div className="personal-specs-inputs">
                      <div className="compact-input-group">
                        <label>Sets</label>
                        <input
                          type="number"
                          min="1"
                          max="12"
                          value={ex.targetSets}
                          onChange={(e) => handleUpdatePersonalExerciseField(eIdx, 'targetSets', Number(e.target.value))}
                        />
                      </div>
                      <div className="compact-input-group">
                        <label>Reps</label>
                        <input
                          type="text"
                          placeholder="8-12"
                          value={ex.targetReps}
                          onChange={(e) => handleUpdatePersonalExerciseField(eIdx, 'targetReps', e.target.value)}
                        />
                      </div>
                      <div className="compact-input-group">
                        <label>Rest (s)</label>
                        <input
                          type="number"
                          min="15"
                          step="15"
                          value={ex.restSeconds}
                          onChange={(e) => handleUpdatePersonalExerciseField(eIdx, 'restSeconds', Number(e.target.value))}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn-remove-icon"
                      onClick={() => handleRemovePersonalExercise(eIdx)}
                      title="Remove exercise"
                    >
                      ✕
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="personal-footer-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setIsPickerOpen(true);
                  setPickerSearch('');
                  setPickerCategory('All');
                }}
              >
                + Add Another Exercise
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleStartPersonalWorkout}
                disabled={personalWorkout.exercises.length === 0}
              >
                Start This Workout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Candidate Workout Options Modal */}
      {showCandidateModal && candidates.length > 0 && (
        <div className="candidate-modal-overlay" onClick={() => setShowCandidateModal(false)}>
          <div className="candidate-modal" onClick={(e) => e.stopPropagation()}>
            <div className="candidate-modal-header">
              <div>
                <h2>Choose Your Training Program</h2>
                <p>Arc generated 3 distinct candidate options based on your goals, equipment, and health constraints. Compare and select your active routine.</p>
              </div>
              <button className="close-btn" onClick={() => setShowCandidateModal(false)}>✕</button>
            </div>

            {/* 3 Candidate Selector Tabs */}
            <div className="candidate-tabs-bar">
              {candidates.map((cand, cIdx) => (
                <button
                  key={cand.optionId || cIdx}
                  type="button"
                  className={`candidate-option-btn ${selectedCandidateIdx === cIdx ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedCandidateIdx(cIdx);
                    setCandidateDayIdx(0);
                  }}
                >
                  <div className="candidate-opt-head">
                    <span className="candidate-opt-title">{cand.label}</span>
                    <span className="candidate-opt-badge">{cand.badge}</span>
                  </div>
                  <p className="candidate-opt-desc">{cand.description}</p>
                </button>
              ))}
            </div>

            {/* Preview of the Selected Candidate */}
            {candidates[selectedCandidateIdx] && (
              <div className="candidate-preview-body">
                <div className="candidate-meta-banner">
                  <div>
                    <span className="candidate-meta-title">{candidates[selectedCandidateIdx].program.name}</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginLeft: '0.5rem' }}>
                      ({candidates[selectedCandidateIdx].program.daysPerWeek} Days/Week • {candidates[selectedCandidateIdx].program.goal})
                    </span>
                  </div>

                  {/* Day Navigation within candidate */}
                  <div className="candidate-days-chips">
                    {candidates[selectedCandidateIdx].program.days?.map((d, dIdx) => (
                      <button
                        key={dIdx}
                        type="button"
                        className={`candidate-day-chip ${candidateDayIdx === dIdx ? 'active' : ''}`}
                        onClick={() => setCandidateDayIdx(dIdx)}
                      >
                        Day {d.dayNumber || (dIdx + 1)}: {d.name.split('—')[1] || d.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Day Exercise List */}
                {candidates[selectedCandidateIdx].program.days?.[candidateDayIdx] && (
                  <div className="candidate-exercises-grid">
                    {candidates[selectedCandidateIdx].program.days[candidateDayIdx].exercises.map((ex, eIdx) => (
                      <div key={eIdx} className="candidate-exercise-card">
                        <div className="candidate-ex-name">
                          {eIdx + 1}. {ex.name}
                        </div>
                        <div className="candidate-ex-specs">
                          <span>Sets: <strong>{ex.sets}</strong></span>
                          <span>Reps: <strong>{ex.targetReps}</strong></span>
                          <span>Rest: <strong>{ex.restSeconds}s</strong></span>
                        </div>
                        {ex.notes && (
                          <div className="candidate-ex-notes">
                            {ex.notes}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="candidate-modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleGenerateProgram}
                disabled={generating || selectingCandidate}
              >
                {generating ? 'Regenerating...' : '🔄 Regenerate Different Options'}
              </button>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCandidateModal(false)}
                  disabled={selectingCandidate}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleConfirmSelectedCandidate}
                  disabled={selectingCandidate}
                >
                  {selectingCandidate ? 'Activating Program...' : '✓ Select & Activate This Workout'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Exercise Picker Modal for Personal Workout */}
      {isPickerOpen && (
        <div className="picker-modal-overlay" onClick={() => setIsPickerOpen(false)}>
          <div className="picker-modal" onClick={(e) => e.stopPropagation()}>
            <div className="picker-header">
              <h3>Select Exercise</h3>
              <button className="close-btn" onClick={() => setIsPickerOpen(false)}>✕</button>
            </div>

            <div className="picker-search-bar">
              <input
                type="text"
                placeholder="Search exercise..."
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                autoFocus
              />
            </div>

            <div className="picker-categories">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`picker-cat-chip ${pickerCategory === c ? 'active' : ''}`}
                  onClick={() => setPickerCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="picker-results-list">
              {filteredPickerExercises.map((ex) => (
                <div
                  key={ex._id || ex.name}
                  className="picker-item"
                  onClick={() => handleAddExerciseToPersonal(ex.name)}
                >
                  <div className="picker-item-left">
                    <span className="picker-item-name">{ex.name}</span>
                    <span className="picker-item-category">{ex.category} • {ex.equipment || 'Bodyweight'}</span>
                  </div>
                  <button type="button" className="btn btn-secondary btn-xs">+ Add</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Workout;
