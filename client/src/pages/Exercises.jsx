import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getExercises, getExerciseHistory, logWorkoutSession } from '../services/api';
import { useToast } from '../context/ToastContext';
import './Exercises.css';

/**
 * Plain language dictionary for safety contraindications
 */
const PLAIN_LANGUAGE_MAP = {
  'olecranon bursitis': {
    plain: 'Pain, tenderness, or swelling around the back tip of your elbow.',
    technical: 'Olecranon bursitis'
  },
  'medial epicondylitis': {
    plain: 'Soreness on the inside of your elbow when gripping or pulling.',
    technical: 'Medial epicondylitis / Golfer\'s elbow'
  },
  'lateral epicondylitis': {
    plain: 'Discomfort on the outside of your elbow when extending your wrist.',
    technical: 'Lateral epicondylitis / Tennis elbow'
  },
  'subacromial impingement': {
    plain: 'Pinching or catching sensation at the top or front of the shoulder when lifting overhead.',
    technical: 'Subacromial impingement'
  },
  'rotator cuff tear': {
    plain: 'Weakness or sharp ache deep in the shoulder joint during rotation.',
    technical: 'Rotator cuff injury'
  },
  'lumbar disc herniation': {
    plain: 'Sharp lower back pain or numbness radiating into the hips or legs.',
    technical: 'Lumbar disc pathology'
  },
  'patellar tendinopathy': {
    plain: 'Aching directly below the kneecap during squats or jumping movements.',
    technical: 'Patellar tendinopathy / Jumper\'s knee'
  },
  'plantar fasciitis': {
    plain: 'Stabbing heel pain, especially during early morning footsteps.',
    technical: 'Plantar fasciitis'
  },
  'hypertension': {
    plain: 'High blood pressure (avoid prolonged breath-holding or excessive straining).',
    technical: 'Hypertension precautions'
  },
  'cervical strain': {
    plain: 'Neck stiffness and upper trap spasm.',
    technical: 'Cervical spine strain'
  },
  'shoulder impingement': {
    plain: 'Pinching at the top of the shoulder joint during pressing.',
    technical: 'Shoulder impingement syndrome'
  },
  'lower back pain': {
    plain: 'Aching or stiffness across the lower lumbar spine.',
    technical: 'Lumbar strain'
  },
  'wrist sprain': {
    plain: 'Discomfort when loading the wrist in extension.',
    technical: 'Wrist ligament strain'
  }
};

function formatSafetyNote(rawString) {
  if (!rawString) return null;
  const key = rawString.trim().toLowerCase();
  if (PLAIN_LANGUAGE_MAP[key]) {
    return PLAIN_LANGUAGE_MAP[key];
  }
  return {
    plain: `Discomfort or irritation in ${rawString}.`,
    technical: rawString
  };
}

export default function Exercises() {
  const navigate = useNavigate();
  const toast = useToast();
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeExercise, setActiveExercise] = useState(null);
  const [exerciseHistory, setExerciseHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Direct Exercise Live Logger State
  const [isLoggingDirect, setIsLoggingDirect] = useState(false);
  const [directSets, setDirectSets] = useState([{ setNumber: 1, weight: '', reps: '' }]);

  const userId = localStorage.getItem('arc_user_id');
  const categories = ['All', 'Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Glutes', 'Calves'];

  useEffect(() => {
    fetchExerciseCatalog();
  }, []);

  const fetchExerciseCatalog = async () => {
    try {
      setLoading(true);
      const res = await getExercises();
      const loaded = res.exercises || [];
      setExercises(loaded);
      if (loaded.length > 0 && !activeExercise) {
        handleSelectExercise(loaded[0]);
      }
    } catch (err) {
      setError(err.message);
      toast.error('Failed to load exercise catalog: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectExercise = async (ex) => {
    setActiveExercise(ex);
    setIsLoggingDirect(false);
    setDirectSets([{ setNumber: 1, weight: '', reps: '' }]);

    if (userId) {
      try {
        setHistoryLoading(true);
        const hist = await getExerciseHistory(ex.name, userId);
        setExerciseHistory(hist);
      } catch (err) {
        console.warn('History fetch note:', err.message);
      } finally {
        setHistoryLoading(false);
      }
    }
  };

  const handleAddDirectSet = () => {
    const lastSet = directSets[directSets.length - 1];
    setDirectSets([
      ...directSets,
      {
        setNumber: directSets.length + 1,
        weight: lastSet ? lastSet.weight : '',
        reps: lastSet ? lastSet.reps : ''
      }
    ]);
  };

  const handleRemoveDirectSet = (setIdx) => {
    if (directSets.length <= 1) return;
    setDirectSets(directSets.filter((_, idx) => idx !== setIdx).map((s, i) => ({ ...s, setNumber: i + 1 })));
  };

  const handleUpdateDirectSet = (index, field, value) => {
    const updated = [...directSets];
    updated[index][field] = value;
    setDirectSets(updated);
  };

  const handleFinishDirectLogging = async () => {
    if (!userId) {
      toast.warning('Please log in to save exercise sessions.');
      navigate('/auth');
      return;
    }

    const validSets = directSets
      .filter(s => s.weight !== '' && s.reps !== '' && !isNaN(Number(s.weight)) && !isNaN(Number(s.reps)) && Number(s.reps) > 0)
      .map((s, idx) => ({
        setNumber: idx + 1,
        weight: Number(s.weight),
        reps: Math.round(Number(s.reps)),
        completed: true
      }));

    if (validSets.length === 0) {
      toast.error('Please enter valid weight and reps for at least 1 set.');
      return;
    }

    try {
      const payload = {
        userId,
        workoutDayName: `Direct Log — ${activeExercise.name}`,
        durationMinutes: 15,
        exercises: [
          {
            exerciseName: activeExercise.name,
            sets: validSets
          }
        ]
      };

      const res = await logWorkoutSession(payload);
      let prMsg = '';
      if (res.newPRs && res.newPRs.length > 0) {
        prMsg = ' New PR achieved!';
      }
      toast.success(`Logged ${validSets.length} sets for ${activeExercise.name}.${prMsg}`);
      
      const hist = await getExerciseHistory(activeExercise.name, userId);
      setExerciseHistory(hist);
      setIsLoggingDirect(false);
    } catch (err) {
      toast.error('Failed to log exercise: ' + err.message);
    }
  };

  const matchesMuscleFilter = (ex, filter) => {
    if (!filter || filter === 'All') return true;
    const fLower = filter.toLowerCase();

    if (fLower === 'chest') {
      return ex.category?.toLowerCase() === 'chest' || 
        ex.primaryMuscles?.some(m => /chest|pectoral/i.test(m)) ||
        ex.secondaryMuscles?.some(m => /chest|pectoral/i.test(m));
    }
    if (fLower === 'back') {
      return ex.category?.toLowerCase() === 'back' || 
        ex.primaryMuscles?.some(m => /back|lat|trap|rhomboid|erector/i.test(m)) ||
        ex.secondaryMuscles?.some(m => /back|lat|trap|rhomboid/i.test(m));
    }
    if (fLower === 'shoulders') {
      return ex.category?.toLowerCase() === 'shoulders' || 
        ex.primaryMuscles?.some(m => /shoulder|delt/i.test(m)) ||
        ex.secondaryMuscles?.some(m => /shoulder|delt/i.test(m));
    }
    if (fLower === 'arms') {
      return ex.category?.toLowerCase() === 'arms' || 
        ex.primaryMuscles?.some(m => /arm|bicep|tricep|brachii|forearm/i.test(m)) ||
        ex.secondaryMuscles?.some(m => /arm|bicep|tricep|brachii|forearm/i.test(m));
    }
    if (fLower === 'legs') {
      return ex.category?.toLowerCase() === 'legs' || 
        ex.primaryMuscles?.some(m => /leg|quad|hamstring|glute|calf|calves|adductor|abductor/i.test(m)) ||
        ex.secondaryMuscles?.some(m => /leg|quad|hamstring|glute|calf/i.test(m));
    }
    if (fLower === 'core') {
      return ex.category?.toLowerCase() === 'core' || 
        ex.primaryMuscles?.some(m => /core|ab|abdominal|oblique|spine|transverse/i.test(m)) ||
        ex.secondaryMuscles?.some(m => /core|ab|abdominal|oblique/i.test(m));
    }
    if (fLower === 'glutes') {
      return ex.primaryMuscles?.some(m => /glute|hip/i.test(m)) ||
        ex.secondaryMuscles?.some(m => /glute|hip/i.test(m)) ||
        /glute|hip thrust|deadlift|squat|lunge|split squat|rdl/i.test(ex.name);
    }
    if (fLower === 'calves') {
      return ex.primaryMuscles?.some(m => /calf|calves|gastrocnemius|soleus/i.test(m)) ||
        ex.secondaryMuscles?.some(m => /calf|calves/i.test(m)) ||
        /calf/i.test(ex.name);
    }

    return ex.category?.toLowerCase() === fLower;
  };

  const filteredExercises = exercises.filter((ex) => {
    const matchesCat = matchesMuscleFilter(ex, selectedCategory);
    const trimmedSearch = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !trimmedSearch ||
      ex.name.toLowerCase().includes(trimmedSearch) ||
      ex.primaryMuscles?.some((m) => m.toLowerCase().includes(trimmedSearch)) ||
      ex.secondaryMuscles?.some((m) => m.toLowerCase().includes(trimmedSearch)) ||
      ex.category?.toLowerCase().includes(trimmedSearch);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="exercises-page container">
      <div className="exercises-header">
        <div>
          <h1>Exercise Catalog</h1>
          <p className="exercises-subtitle">
            Movement library with biomechanics guidance, plain-language safety precautions, and personal performance history.
          </p>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="exercises-layout">
        {/* Left Column: Filter & Exercise List */}
        <div className="catalog-sidebar">
          <div className="search-bar">
            <input
              type="text"
              placeholder="Search by name or muscle..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="category-chips-row">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                className={`cat-chip ${selectedCategory === c ? 'active' : ''}`}
                onClick={() => setSelectedCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="loading-container">
              <div className="spinner"></div>
              <p>Loading exercises...</p>
            </div>
          ) : (
            <div className="exercise-list-scroll">
              {filteredExercises.map((ex) => {
                const isSelected = activeExercise && (activeExercise._id === ex._id || activeExercise.name === ex.name);
                return (
                  <div
                    key={ex._id || ex.name}
                    className={`exercise-list-card ${isSelected ? 'active' : ''}`}
                    onClick={() => handleSelectExercise(ex)}
                  >
                    <div className="ex-card-main">
                      <span className="ex-name">{ex.name}</span>
                      <span className="ex-cat">{ex.category} • {ex.equipment || 'Bodyweight'}</span>
                    </div>
                    {ex.movementPattern && (
                      <span className="pattern-pill">{ex.movementPattern}</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Exercise Detail & Logger */}
        <div className="exercise-detail-panel">
          {activeExercise ? (
            <div className="detail-card">
              <div className="detail-header">
                <div>
                  <div className="detail-tags">
                    <span className="tag-cat">{activeExercise.category}</span>
                    <span className="tag-pattern">{activeExercise.movementPattern || 'Compound'}</span>
                    <span className="tag-diff">{activeExercise.difficulty || 'Intermediate'}</span>
                  </div>
                  <h2>{activeExercise.name}</h2>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setIsLoggingDirect(!isLoggingDirect)}
                >
                  {isLoggingDirect ? 'Close Logger' : 'Log Sets'}
                </button>
              </div>

              {/* Direct Logger Drawer */}
              {isLoggingDirect && (
                <div className="direct-logger-box">
                  <div className="direct-logger-head">
                    <h4>Log Sets for {activeExercise.name}</h4>
                    <span>Saved directly to your workout history and PR records</span>
                  </div>

                  <div className="direct-sets-table">
                    <div className="sets-row-header">
                      <span>Set</span>
                      <span>Weight (kg)</span>
                      <span>Reps</span>
                      <span>Action</span>
                    </div>

                    {directSets.map((s, idx) => (
                      <div key={idx} className="sets-row-input">
                        <span className="set-num">{s.setNumber}</span>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={s.weight}
                          onChange={(e) => handleUpdateDirectSet(idx, 'weight', e.target.value)}
                        />
                        <input
                          type="number"
                          min="1"
                          value={s.reps}
                          onChange={(e) => handleUpdateDirectSet(idx, 'reps', e.target.value)}
                        />
                        <button
                          type="button"
                          className="remove-set-btn"
                          disabled={directSets.length <= 1}
                          onClick={() => handleRemoveDirectSet(idx)}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="direct-logger-footer">
                    <button type="button" className="btn btn-secondary btn-xs" onClick={handleAddDirectSet}>
                      + Add Set
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleFinishDirectLogging}>
                      Save Sets to History
                    </button>
                  </div>
                </div>
              )}

              {/* Section: Works */}
              <div className="info-block">
                <h3>Target Muscles</h3>
                <div className="muscles-tags-list">
                  {activeExercise.primaryMuscles?.map((m, i) => (
                    <span key={i} className="muscle-chip primary">{m} (Primary)</span>
                  ))}
                  {activeExercise.secondaryMuscles?.map((m, i) => (
                    <span key={i} className="muscle-chip secondary">{m} (Secondary)</span>
                  ))}
                </div>
              </div>

              {/* Section: How to do it */}
              <div className="info-block">
                <h3>Execution Technique</h3>
                <p className="instructions-text">
                  {activeExercise.instructions || 'Maintain an active braced core, execute the lowering phase with control (2–3 seconds), pause briefly at the full range of motion, and drive up with intent.'}
                </p>
              </div>

              {/* Section: Safety & Plain-Language Guidance */}
              {activeExercise.contraindications && activeExercise.contraindications.length > 0 && (
                <div className="safety-warning-card">
                  <h4>When to Pause or Adjust</h4>
                  <p className="safety-intro">Avoid or modify this movement if you are currently experiencing any of the following:</p>
                  <ul className="safety-list">
                    {activeExercise.contraindications.map((c, i) => {
                      const formatted = formatSafetyNote(c);
                      return (
                        <li key={i}>
                          <span className="safety-plain">{formatted.plain}</span>
                          {formatted.technical && formatted.technical.toLowerCase() !== formatted.plain.toLowerCase() && (
                            <span className="safety-tech-tag"> (Technical note: {formatted.technical})</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  <p className="safety-remedy">
                    If this movement causes sharp joint discomfort, stop immediately and use a neutral-grip dumbbell alternative or machine equivalent.
                  </p>
                </div>
              )}

              {/* Section: Performance History */}
              <div className="info-block">
                <h3>Your Performance History</h3>
                {historyLoading ? (
                  <p className="history-loading">Fetching performance logs...</p>
                ) : exerciseHistory?.history?.length > 0 ? (
                  <div className="history-summary-box">
                    <div className="history-stats-ribbon">
                      <div className="stat-item">
                        <span className="stat-label">Heaviest Logged</span>
                        <span className="stat-val">{exerciseHistory.stats.heaviestWeightKg} kg</span>
                      </div>
                      <div className="stat-item">
                        <span className="stat-label">Est. 1RM</span>
                        <span className="stat-val">{exerciseHistory.stats.bestEstimated1RMKg} kg</span>
                      </div>
                      <div className="stat-item">
                        <span className="stat-label">Total Sessions</span>
                        <span className="stat-val">{exerciseHistory.stats.totalSessions}</span>
                      </div>
                    </div>

                    <div className="recent-history-entries">
                      {exerciseHistory.history.slice(0, 5).map((h, idx) => (
                        <div key={idx} className="history-entry-row">
                          <span className="h-date">{new Date(h.date).toLocaleDateString()}</span>
                          <span className="h-sets">{h.sets?.map(s => `${s.weight}kg × ${s.reps}`).join(', ')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="no-history-note">
                    <p>No workout sessions logged for {activeExercise.name} yet.</p>
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      onClick={() => setIsLoggingDirect(true)}
                    >
                      Log First Set
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="empty-selection">
              <p>Select an exercise from the list to view technique cues and historical logs.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
