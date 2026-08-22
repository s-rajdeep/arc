import React, { useState, useEffect } from 'react';
import { getExercises, getExerciseHistory, logWorkoutSession } from '../services/api';
import './Exercises.css';

export default function Exercises() {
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
  const [directSets, setDirectSets] = useState([{ setNumber: 1, weight: 20, reps: 10 }]);
  const [logSuccess, setLogSuccess] = useState('');

  const userId = localStorage.getItem('arc_user_id');

  const categories = ['All', 'Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Full Body'];

  useEffect(() => {
    fetchExerciseCatalog();
  }, []);

  const fetchExerciseCatalog = async () => {
    try {
      setLoading(true);
      const res = await getExercises();
      setExercises(res.exercises || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectExercise = async (ex) => {
    setActiveExercise(ex);
    setIsLoggingDirect(false);
    setLogSuccess('');
    setDirectSets([{ setNumber: 1, weight: 20, reps: 10 }]);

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
        weight: lastSet ? lastSet.weight : 20,
        reps: lastSet ? lastSet.reps : 10
      }
    ]);
  };

  const handleUpdateDirectSet = (index, field, value) => {
    const updated = [...directSets];
    updated[index][field] = Number(value);
    setDirectSets(updated);
  };

  const handleFinishDirectLogging = async () => {
    if (!userId) {
      alert('Please set up or log into your Arc profile to save exercise sessions.');
      return;
    }

    try {
      const payload = {
        userId,
        workoutDayName: `Direct Exercise — ${activeExercise.name}`,
        durationMinutes: 15,
        exercises: [
          {
            exerciseName: activeExercise.name,
            sets: directSets.map((s, idx) => ({
              setNumber: idx + 1,
              weight: Number(s.weight),
              reps: Number(s.reps),
              completed: true
            }))
          }
        ]
      };

      const res = await logWorkoutSession(payload);
      let prMsg = '';
      if (res.newPRs && res.newPRs.length > 0) {
        prMsg = ' 🏆 NEW PR ACHIEVED!';
      }
      setLogSuccess(`Successfully logged ${directSets.length} sets for ${activeExercise.name}!${prMsg}`);
      
      // Refresh history
      const hist = await getExerciseHistory(activeExercise.name, userId);
      setExerciseHistory(hist);
      setIsLoggingDirect(false);
    } catch (err) {
      alert('Failed to log exercise: ' + err.message);
    }
  };

  const filteredExercises = exercises.filter((ex) => {
    const matchesCat = selectedCategory === 'All' || ex.category === selectedCategory;
    const matchesSearch =
      !searchTerm ||
      ex.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ex.primaryMuscles.some((m) => m.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesCat && matchesSearch;
  });

  return (
    <div className="exercises-page">
      <div className="exercises-header">
        <h1>📚 Standard Exercise Catalog</h1>
        <p>Evidence-based movement patterns, execution cues, safety contraindications, and your personal PR history.</p>
      </div>

      {/* Search & Filter Bar */}
      <div className="exercises-toolbar">
        <input
          type="text"
          className="exercises-search"
          placeholder="🔍 Search by exercise name, muscle (e.g. Quads, Chest)..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <div className="category-pills">
          {categories.map((cat) => (
            <button
              key={cat}
              className={`cat-pill ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="loading-spinner">Loading exercise catalog...</div>
      ) : error ? (
        <div className="error-card">{error}</div>
      ) : (
        <div className="exercises-grid">
          {filteredExercises.map((ex) => (
            <div
              key={ex._id || ex.name}
              className={`exercise-card ${activeExercise?.name === ex.name ? 'selected' : ''}`}
              onClick={() => handleSelectExercise(ex)}
            >
              <div className="ex-card-top">
                <span className="ex-badge-cat">{ex.category}</span>
                <span className="ex-badge-equip">{ex.equipment}</span>
              </div>
              <h3 className="ex-name">{ex.name}</h3>
              <p className="ex-muscles">
                <strong>Target:</strong> {ex.primaryMuscles.join(', ')}
              </p>
              <div className="ex-pattern-pill">{ex.movementPattern}</div>
            </div>
          ))}
        </div>
      )}

      {/* Exercise Detail Modal / Slide-out */}
      {activeExercise && (
        <div className="exercise-modal-overlay" onClick={() => setActiveExercise(null)}>
          <div className="exercise-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-btn" onClick={() => setActiveExercise(null)}>
              ✕
            </button>

            <div className="modal-header">
              <span className="ex-badge-cat">{activeExercise.category}</span>
              <h2>{activeExercise.name}</h2>
              <div className="modal-meta-row">
                <span>
                  <strong>Equipment:</strong> {activeExercise.equipment}
                </span>
                <span>•</span>
                <span>
                  <strong>Pattern:</strong> {activeExercise.movementPattern}
                </span>
                <span>•</span>
                <span>
                  <strong>Difficulty:</strong> {activeExercise.difficulty}
                </span>
              </div>
            </div>

            {logSuccess && <div className="ex-success-banner">{logSuccess}</div>}

            {/* Direct Logging Mode */}
            {isLoggingDirect ? (
              <div className="direct-logger-box">
                <div className="direct-logger-header">
                  <h3>⏱️ Live Exercise Logger — {activeExercise.name}</h3>
                  <button className="cancel-log-btn" onClick={() => setIsLoggingDirect(false)}>
                    Cancel
                  </button>
                </div>

                <div className="direct-sets-table">
                  <div className="set-row header">
                    <span>Set</span>
                    <span>Weight (kg)</span>
                    <span>Reps</span>
                  </div>
                  {directSets.map((s, idx) => (
                    <div key={idx} className="set-row">
                      <span className="set-num">#{s.setNumber}</span>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={s.weight}
                        onChange={(e) => handleUpdateDirectSet(idx, 'weight', e.target.value)}
                      />
                      <input
                        type="number"
                        min="1"
                        value={s.reps}
                        onChange={(e) => handleUpdateDirectSet(idx, 'reps', e.target.value)}
                      />
                    </div>
                  ))}
                </div>

                <div className="direct-actions-row">
                  <button className="add-set-btn" onClick={handleAddDirectSet}>
                    + Add Set
                  </button>
                  <button className="save-session-btn" onClick={handleFinishDirectLogging}>
                    ✓ Save & Update PRs
                  </button>
                </div>
              </div>
            ) : (
              <div className="direct-start-cta">
                <button className="start-direct-btn" onClick={() => setIsLoggingDirect(true)}>
                  ▶ Start Logging This Exercise Directly
                </button>
              </div>
            )}

            {/* Stats & PRs */}
            {exerciseHistory && exerciseHistory.stats && (
              <div className="ex-stats-ribbon">
                <div className="stat-box">
                  <span className="stat-label">Heaviest Load</span>
                  <span className="stat-val">{exerciseHistory.stats.heaviestWeightKg} kg</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Est. 1RM</span>
                  <span className="stat-val">{exerciseHistory.stats.bestEstimated1RMKg} kg</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Lifetime Sets</span>
                  <span className="stat-val">{exerciseHistory.stats.totalSets} sets</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Total Volume</span>
                  <span className="stat-val">{exerciseHistory.stats.totalVolumeKg.toLocaleString()} kg</span>
                </div>
              </div>
            )}

            {/* Technique Cues & Safety */}
            <div className="modal-section">
              <h4>🎯 Technique & Execution Cues</h4>
              <ul className="cues-list">
                {activeExercise.techniqueCues && activeExercise.techniqueCues.length > 0 ? (
                  activeExercise.techniqueCues.map((cue, i) => <li key={i}>{cue}</li>)
                ) : (
                  <li>Focus on controlled eccentric tempo and full active range of motion.</li>
                )}
              </ul>
            </div>

            {activeExercise.safetyNotes && (
              <div className="modal-section safety">
                <h4>🛡️ Safety Notes & Precautions</h4>
                <p>{activeExercise.safetyNotes}</p>
                {activeExercise.contraindications && activeExercise.contraindications.length > 0 && (
                  <div className="contra-tags">
                    <strong>Contraindicated for:</strong>{' '}
                    {activeExercise.contraindications.map((c, idx) => (
                      <span key={idx} className="contra-tag">
                        {c}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Past Performance History */}
            {exerciseHistory && exerciseHistory.history && exerciseHistory.history.length > 0 && (
              <div className="modal-section">
                <h4>📈 Your Recent Performance History</h4>
                <div className="history-logs-list">
                  {exerciseHistory.history.slice(0, 5).map((log, i) => (
                    <div key={i} className="history-log-row">
                      <span className="log-date">{new Date(log.date).toLocaleDateString()}</span>
                      <div className="log-sets-chips">
                        {log.sets.map((s, sIdx) => (
                          <span key={sIdx} className="log-set-chip">
                            {s.weight}kg × {s.reps}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
