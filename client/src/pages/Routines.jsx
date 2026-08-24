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
import { useToast } from '../context/ToastContext';
import './Routines.css';

export default function Routines() {
  const navigate = useNavigate();
  const toast = useToast();
  const [routines, setRoutines] = useState([]);
  const [exerciseCatalog, setExerciseCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Builder Modal State
  const [isBuilding, setIsBuilding] = useState(false);
  const [activePickerDayIndex, setActivePickerDayIndex] = useState(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerCategory, setPickerCategory] = useState('All');

  const [newRoutine, setNewRoutine] = useState({
    name: '',
    description: '',
    splitType: 'Push / Pull / Legs',
    daysPerWeek: 3,
    days: [
      {
        dayNumber: 1,
        name: 'Day 1',
        exercises: []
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
      toast.error('Failed to load training splits: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleActivate = async (routineId) => {
    if (!userId) {
      toast.warning('Please log into your Arc profile to activate routines.');
      navigate('/auth');
      return;
    }
    try {
      const res = await activateRoutine(routineId, userId);
      toast.success(res.message || 'Routine activated as your active split.');
      loadRoutinesAndCatalog();
    } catch (err) {
      toast.error('Failed to activate routine: ' + err.message);
    }
  };

  const handleDuplicate = async (routineId) => {
    if (!userId) {
      toast.warning('Please log into your Arc profile to duplicate routines.');
      navigate('/auth');
      return;
    }
    try {
      await duplicateRoutine(routineId, userId);
      toast.success('Routine duplicated to your collection.');
      loadRoutinesAndCatalog();
    } catch (err) {
      toast.error('Failed to duplicate routine: ' + err.message);
    }
  };

  const handleDelete = async (routineId) => {
    if (!window.confirm('Delete this custom routine?')) return;
    try {
      await deleteRoutine(routineId);
      toast.success('Routine removed.');
      loadRoutinesAndCatalog();
    } catch (err) {
      toast.error('Failed to delete routine: ' + err.message);
    }
  };

  // Day Operations
  const handleAddDay = () => {
    setNewRoutine(prev => ({
      ...prev,
      days: [
        ...prev.days,
        {
          dayNumber: prev.days.length + 1,
          name: `Day ${prev.days.length + 1}`,
          exercises: []
        }
      ]
    }));
  };

  const handleRemoveDay = (dayIndex) => {
    if (newRoutine.days.length <= 1) {
      toast.warning('Routine must have at least 1 workout day.');
      return;
    }
    setNewRoutine(prev => {
      const updated = prev.days.filter((_, idx) => idx !== dayIndex);
      return {
        ...prev,
        days: updated.map((d, i) => ({ ...d, dayNumber: i + 1 }))
      };
    });
  };

  // Exercise Operations inside Day
  const handleOpenPicker = (dayIndex) => {
    setActivePickerDayIndex(dayIndex);
    setPickerSearch('');
    setPickerCategory('All');
  };

  const handleSelectPickerExercise = (exerciseName) => {
    if (activePickerDayIndex === null) return;
    const updatedDays = [...newRoutine.days];
    updatedDays[activePickerDayIndex].exercises.push({
      exerciseName,
      sets: 3,
      targetReps: '8-12',
      restSeconds: 90
    });
    setNewRoutine({ ...newRoutine, days: updatedDays });
    setActivePickerDayIndex(null);
    toast.info(`Added ${exerciseName}`);
  };

  const handleRemoveExercise = (dayIndex, exIndex) => {
    const updatedDays = [...newRoutine.days];
    updatedDays[dayIndex].exercises.splice(exIndex, 1);
    setNewRoutine({ ...newRoutine, days: updatedDays });
  };

  const handleMoveExercise = (dayIndex, exIndex, direction) => {
    const updatedDays = [...newRoutine.days];
    const exercises = updatedDays[dayIndex].exercises;
    const targetIndex = exIndex + direction;
    if (targetIndex < 0 || targetIndex >= exercises.length) return;

    const temp = exercises[exIndex];
    exercises[exIndex] = exercises[targetIndex];
    exercises[targetIndex] = temp;
    setNewRoutine({ ...newRoutine, days: updatedDays });
  };

  const handleCreateRoutineSubmit = async (e) => {
    e.preventDefault();
    if (!userId) {
      toast.warning('Please log in to save custom routines.');
      navigate('/auth');
      return;
    }

    if (!newRoutine.name.trim()) {
      toast.error('Please enter a name for the routine.');
      return;
    }

    for (const d of newRoutine.days) {
      if (!d.exercises || d.exercises.length === 0) {
        toast.error(`Workout "${d.name}" must contain at least 1 exercise.`);
        return;
      }
    }

    try {
      await createRoutine({
        ...newRoutine,
        userId,
        isActive: true
      });
      setIsBuilding(false);
      toast.success(`"${newRoutine.name}" created and set as active routine.`);
      loadRoutinesAndCatalog();
    } catch (err) {
      toast.error('Failed to create routine: ' + err.message);
    }
  };

  const filteredPickerExercises = exerciseCatalog.filter((ex) => {
    const matchCat = pickerCategory === 'All' || ex.category.toLowerCase() === pickerCategory.toLowerCase();
    const matchSearch = !pickerSearch || ex.name.toLowerCase().includes(pickerSearch.toLowerCase()) || ex.primaryMuscles?.some(m => m.toLowerCase().includes(pickerSearch.toLowerCase()));
    return matchCat && matchSearch;
  });

  const categories = ['All', 'Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Full Body'];

  return (
    <div className="routines-page container">
      <div className="routines-header">
        <div>
          <h1>Saved Training Splits</h1>
          <p className="routines-subtitle">Structured workout programs with active split tracking and exercise customization.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setIsBuilding(true)}>
          Create Split
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {loading ? (
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading training splits...</p>
        </div>
      ) : routines.length === 0 ? (
        <div className="empty-card">
          <h3>No routines available</h3>
          <p>Create your first custom routine or activate a workout split.</p>
          <button className="btn btn-primary" onClick={() => setIsBuilding(true)}>
            Create Routine
          </button>
        </div>
      ) : (
        <div className="routines-grid">
          {routines.map((r) => (
            <div key={r._id} className={`routine-card ${r.isActive ? 'active-split' : ''}`}>
              <div className="routine-card-top">
                <span className="split-type-pill">{r.splitType}</span>
                {r.isTemplate && <span className="badge-subtle">System Template</span>}
                {r.isActive && <span className="badge-active">Active</span>}
              </div>

              <h2 className="routine-name">{r.name}</h2>
              <p className="routine-desc">{r.description || `${r.days?.length || 3}-day progressive training split`}</p>

              <div className="routine-days-preview">
                {r.days?.map((d) => (
                  <div key={d.dayNumber} className="day-preview-item">
                    <span className="day-title">{d.name}</span>
                    <span className="day-ex-count">{d.exercises?.length || 0} exercises</span>
                  </div>
                ))}
              </div>

              <div className="routine-card-actions">
                {!r.isActive ? (
                  <button className="btn btn-primary btn-sm" onClick={() => handleActivate(r._id)}>
                    Activate
                  </button>
                ) : (
                  <span className="active-label">Current Split</span>
                )}
                {r.isTemplate ? (
                  <button className="btn btn-secondary btn-sm" onClick={() => handleDuplicate(r._id)}>
                    Duplicate & Edit
                  </button>
                ) : (
                  <>
                    <button className="btn btn-secondary btn-sm" onClick={() => handleDuplicate(r._id)}>
                      Copy
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => handleDelete(r._id)}>
                      Delete
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Routine Builder Modal */}
      {isBuilding && (
        <div className="builder-modal-overlay">
          <div className="builder-modal">
            <div className="builder-modal-header">
              <h2>Build Custom Training Split</h2>
              <button className="close-btn" onClick={() => setIsBuilding(false)}>✕</button>
            </div>

            <form onSubmit={handleCreateRoutineSubmit} className="builder-form">
              <div className="form-group">
                <label>Split Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 4-Day Upper / Lower Hypertrophy"
                  value={newRoutine.name}
                  onChange={(e) => setNewRoutine({ ...newRoutine, name: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Split Type</label>
                <select
                  value={newRoutine.splitType}
                  onChange={(e) => setNewRoutine({ ...newRoutine, splitType: e.target.value })}
                >
                  <option value="Push / Pull / Legs">Push / Pull / Legs</option>
                  <option value="Upper / Lower">Upper / Lower</option>
                  <option value="Full Body">Full Body</option>
                  <option value="Body Part Split">Body Part Split</option>
                  <option value="Custom">Custom</option>
                </select>
              </div>

              <div className="builder-days-list">
                {newRoutine.days.map((day, dIdx) => (
                  <div key={dIdx} className="builder-day-box">
                    <div className="builder-day-header">
                      <input
                        type="text"
                        className="day-name-input"
                        value={day.name}
                        onChange={(e) => {
                          const updated = [...newRoutine.days];
                          updated[dIdx].name = e.target.value;
                          setNewRoutine({ ...newRoutine, days: updated });
                        }}
                      />
                      <div className="day-header-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          onClick={() => handleOpenPicker(dIdx)}
                        >
                          + Add Exercise
                        </button>
                        {newRoutine.days.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-danger btn-xs"
                            onClick={() => handleRemoveDay(dIdx)}
                            title="Remove Day"
                          >
                            Remove Day
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="builder-exercises-list">
                      {day.exercises.length === 0 ? (
                        <div style={{ padding: '0.85rem', textAlign: 'center', color: 'var(--text-secondary, #94a3b8)', fontSize: '0.875rem' }}>
                          No exercises added to this day yet. Click <strong>+ Add Exercise</strong> above to select movements from the catalog.
                        </div>
                      ) : (
                        day.exercises.map((ex, eIdx) => (
                          <div key={eIdx} className="builder-exercise-row">
                            <div className="ex-reorder-btns">
                              <button
                                type="button"
                                disabled={eIdx === 0}
                                onClick={() => handleMoveExercise(dIdx, eIdx, -1)}
                                title="Move Up"
                              >
                                ▲
                              </button>
                              <button
                                type="button"
                                disabled={eIdx === day.exercises.length - 1}
                                onClick={() => handleMoveExercise(dIdx, eIdx, 1)}
                                title="Move Down"
                              >
                                ▼
                              </button>
                            </div>

                            <div className="ex-name-label">
                              <span className="ex-idx">{eIdx + 1}.</span>
                              <span className="ex-title">{ex.exerciseName}</span>
                            </div>

                            <div className="ex-inputs-group">
                              <div className="input-with-label">
                                <label>Sets</label>
                                <input
                                  type="number"
                                  min="1"
                                  max="10"
                                  value={ex.sets}
                                  onChange={(e) => {
                                    const updated = [...newRoutine.days];
                                    updated[dIdx].exercises[eIdx].sets = Number(e.target.value);
                                    setNewRoutine({ ...newRoutine, days: updated });
                                  }}
                                />
                              </div>
                              <div className="input-with-label">
                                <label>Reps</label>
                                <input
                                  type="text"
                                  placeholder="8-12"
                                  value={ex.targetReps}
                                  onChange={(e) => {
                                    const updated = [...newRoutine.days];
                                    updated[dIdx].exercises[eIdx].targetReps = e.target.value;
                                    setNewRoutine({ ...newRoutine, days: updated });
                                  }}
                                />
                              </div>
                              <div className="input-with-label">
                                <label>Rest (s)</label>
                                <input
                                  type="number"
                                  min="30"
                                  step="15"
                                  value={ex.restSeconds || 90}
                                  onChange={(e) => {
                                    const updated = [...newRoutine.days];
                                    updated[dIdx].exercises[eIdx].restSeconds = Number(e.target.value);
                                    setNewRoutine({ ...newRoutine, days: updated });
                                  }}
                                />
                              </div>
                            </div>

                            <button
                              type="button"
                              className="remove-ex-btn"
                              onClick={() => handleRemoveExercise(dIdx, eIdx)}
                              title="Remove exercise"
                            >
                              ✕
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="builder-footer-row">
                <button type="button" className="btn btn-secondary" onClick={handleAddDay}>
                  + Add Workout Day
                </button>
                <div className="builder-actions-right">
                  <button type="button" className="btn btn-secondary" onClick={() => setIsBuilding(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Save & Activate Split
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Exercise Picker Modal */}
      {activePickerDayIndex !== null && (
        <div className="picker-modal-overlay">
          <div className="picker-modal">
            <div className="picker-header">
              <h3>Select Exercise from Catalog</h3>
              <button className="close-btn" onClick={() => setActivePickerDayIndex(null)}>✕</button>
            </div>

            <div className="picker-search-bar">
              <input
                type="text"
                placeholder="Search exercise or muscle..."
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
                  onClick={() => handleSelectPickerExercise(ex.name)}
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
}
