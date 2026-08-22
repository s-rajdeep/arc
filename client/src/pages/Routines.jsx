import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getRoutines,
  createRoutine,
  deleteRoutine,
  duplicateRoutine,
  activateRoutine,
  getExercises
} from '../services/api';
import './Routines.css';

export default function Routines() {
  const navigate = useNavigate();
  const [routines, setRoutines] = useState([]);
  const [exerciseCatalog, setExerciseCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  // Builder Modal State
  const [isBuilding, setIsBuilding] = useState(false);
  const [newRoutine, setNewRoutine] = useState({
    name: '',
    description: '',
    splitType: 'Push / Pull / Legs',
    daysPerWeek: 3,
    days: [
      {
        dayNumber: 1,
        name: 'Day 1 — Push',
        exercises: [{ exerciseName: 'Barbell Bench Press', sets: 3, targetReps: '8-12', restSeconds: 90 }]
      }
    ]
  });

  const userId = localStorage.getItem('arc_user_id');

  useEffect(() => {
    loadRoutinesAndCatalog();
  }, []);

  const loadRoutinesAndCatalog = async () => {
    try {
      setLoading(true);
      const [routinesRes, exercisesRes] = await Promise.all([
        getRoutines(userId),
        getExercises()
      ]);
      setRoutines(routinesRes.routines || []);
      setExerciseCatalog(exercisesRes.exercises || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleActivate = async (routineId) => {
    if (!userId) {
      alert('Please set up or log in to an Arc account to activate routines.');
      return;
    }
    try {
      const res = await activateRoutine(routineId, userId);
      setSuccessMsg(res.message || 'Routine activated successfully!');
      setTimeout(() => setSuccessMsg(''), 3000);
      loadRoutinesAndCatalog();
    } catch (err) {
      alert('Failed to activate routine: ' + err.message);
    }
  };

  const handleDuplicate = async (routineId) => {
    if (!userId) {
      alert('Please set up or log in to an Arc account to duplicate routines.');
      return;
    }
    try {
      await duplicateRoutine(routineId, userId);
      setSuccessMsg('Routine duplicated to your saved collection.');
      setTimeout(() => setSuccessMsg(''), 3000);
      loadRoutinesAndCatalog();
    } catch (err) {
      alert('Failed to duplicate routine: ' + err.message);
    }
  };

  const handleDelete = async (routineId) => {
    if (!window.confirm('Are you sure you want to delete this routine?')) return;
    try {
      await deleteRoutine(routineId);
      setSuccessMsg('Routine deleted.');
      setTimeout(() => setSuccessMsg(''), 3000);
      loadRoutinesAndCatalog();
    } catch (err) {
      alert('Failed to delete routine: ' + err.message);
    }
  };

  // Add day to new routine builder
  const handleAddDay = () => {
    setNewRoutine({
      ...newRoutine,
      days: [
        ...newRoutine.days,
        {
          dayNumber: newRoutine.days.length + 1,
          name: `Day ${newRoutine.days.length + 1}`,
          exercises: [{ exerciseName: 'Barbell Bench Press', sets: 3, targetReps: '8-12', restSeconds: 90 }]
        }
      ]
    });
  };

  const handleAddExerciseToDay = (dayIndex) => {
    const updatedDays = [...newRoutine.days];
    updatedDays[dayIndex].exercises.push({
      exerciseName: exerciseCatalog[0]?.name || 'Barbell Bench Press',
      sets: 3,
      targetReps: '8-12',
      restSeconds: 90
    });
    setNewRoutine({ ...newRoutine, days: updatedDays });
  };

  const handleCreateRoutineSubmit = async (e) => {
    e.preventDefault();
    if (!userId) {
      alert('Please set up or log in to an Arc account first.');
      return;
    }

    try {
      await createRoutine({
        ...newRoutine,
        userId,
        isActive: true
      });
      setIsBuilding(false);
      setSuccessMsg('Custom split created and activated!');
      setTimeout(() => setSuccessMsg(''), 3000);
      loadRoutinesAndCatalog();
    } catch (err) {
      alert('Failed to create routine: ' + err.message);
    }
  };

  return (
    <div className="routines-page">
      <div className="routines-header">
        <div>
          <h1>🏋️‍♂️ Saved Training Splits & Routines</h1>
          <p>Maintain standard splits (PPL, Upper/Lower) or build your custom progressive routine.</p>
        </div>
        <button className="build-split-btn" onClick={() => setIsBuilding(true)}>
          + Build Custom Split
        </button>
      </div>

      {successMsg && <div className="routines-success-banner">{successMsg}</div>}
      {error && <div className="error-card">{error}</div>}

      {loading ? (
        <div className="loading-spinner">Loading training splits...</div>
      ) : (
        <div className="routines-grid">
          {routines.map((r) => (
            <div key={r._id} className={`routine-card ${r.isActive ? 'active-split' : ''}`}>
              <div className="routine-card-top">
                <span className="split-type-pill">{r.splitType}</span>
                {r.isTemplate && <span className="template-badge">System Template</span>}
                {r.isActive && <span className="active-badge">✓ Active Split</span>}
              </div>

              <h2 className="routine-name">{r.name}</h2>
              <p className="routine-desc">{r.description || `${r.days?.length || 3}-day weekly progressive split`}</p>

              <div className="routine-days-preview">
                {r.days?.map((d) => (
                  <div key={d.dayNumber} className="day-preview-item">
                    <span className="day-title">{d.name}</span>
                    <span className="day-ex-count">{d.exercises?.length || 0} exercises</span>
                  </div>
                ))}
              </div>

              <div className="routine-card-actions">
                {!r.isActive && (
                  <button className="action-btn activate" onClick={() => handleActivate(r._id)}>
                    ✓ Activate Split
                  </button>
                )}
                {r.isTemplate ? (
                  <button className="action-btn duplicate" onClick={() => handleDuplicate(r._id)}>
                    📋 Duplicate & Customize
                  </button>
                ) : (
                  <>
                    <button className="action-btn duplicate" onClick={() => handleDuplicate(r._id)}>
                      📋 Copy
                    </button>
                    <button className="action-btn delete" onClick={() => handleDelete(r._id)}>
                      🗑 Delete
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Builder Modal */}
      {isBuilding && (
        <div className="builder-modal-overlay">
          <div className="builder-modal">
            <button className="modal-close-btn" onClick={() => setIsBuilding(false)}>
              ✕
            </button>
            <h2>🛠️ Build Custom Training Split</h2>
            <form onSubmit={handleCreateRoutineSubmit} className="builder-form">
              <div className="form-group">
                <label>Split Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Hypertrophy PPL or 4-Day Strength"
                  value={newRoutine.name}
                  onChange={(e) => setNewRoutine({ ...newRoutine, name: e.target.value })}
                />
              </div>

              <div className="builder-days-list">
                {newRoutine.days.map((day, dIdx) => (
                  <div key={dIdx} className="builder-day-box">
                    <div className="builder-day-header">
                      <input
                        type="text"
                        value={day.name}
                        onChange={(e) => {
                          const updated = [...newRoutine.days];
                          updated[dIdx].name = e.target.value;
                          setNewRoutine({ ...newRoutine, days: updated });
                        }}
                      />
                      <button
                        type="button"
                        className="add-ex-to-day-btn"
                        onClick={() => handleAddExerciseToDay(dIdx)}
                      >
                        + Add Exercise
                      </button>
                    </div>

                    <div className="builder-exercises-list">
                      {day.exercises.map((ex, eIdx) => (
                        <div key={eIdx} className="builder-exercise-row">
                          <select
                            value={ex.exerciseName}
                            onChange={(e) => {
                              const updated = [...newRoutine.days];
                              updated[dIdx].exercises[eIdx].exerciseName = e.target.value;
                              setNewRoutine({ ...newRoutine, days: updated });
                            }}
                          >
                            {exerciseCatalog.map((catalogEx) => (
                              <option key={catalogEx._id || catalogEx.name} value={catalogEx.name}>
                                {catalogEx.name} ({catalogEx.category})
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min="1"
                            placeholder="Sets"
                            value={ex.sets}
                            onChange={(e) => {
                              const updated = [...newRoutine.days];
                              updated[dIdx].exercises[eIdx].sets = Number(e.target.value);
                              setNewRoutine({ ...newRoutine, days: updated });
                            }}
                          />
                          <input
                            type="text"
                            placeholder="Reps (e.g. 8-12)"
                            value={ex.targetReps}
                            onChange={(e) => {
                              const updated = [...newRoutine.days];
                              updated[dIdx].exercises[eIdx].targetReps = e.target.value;
                              setNewRoutine({ ...newRoutine, days: updated });
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="builder-footer-row">
                <button type="button" className="add-day-btn" onClick={handleAddDay}>
                  + Add Workout Day
                </button>
                <button type="submit" className="save-routine-btn">
                  ✓ Save & Activate Split
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
