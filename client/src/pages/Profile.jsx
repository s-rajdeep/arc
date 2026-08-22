import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getUserById, createUser, updateUser } from '../services/api';
import './Profile.css';

/**
 * Profile Page — Day 6 Polished Profile System
 *
 * Provides a streamlined, accessible form for creating and updating the user's
 * fitness, physical, and nutritional profile.
 */

const GOALS = ['Muscle Gain', 'Fat Loss', 'Maintenance', 'Strength', 'General Fitness'];
const EXPERIENCE_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const EQUIPMENT_OPTIONS = ['Full Gym', 'Dumbbells Only', 'Barbells & Plates', 'Bodyweight', 'Resistance Bands', 'Home Gym', 'Cables & Machines'];
const DIET_OPTIONS = ['No Preference', 'Vegetarian', 'Vegan', 'Keto', 'Paleo', 'Mediterranean', 'High Protein'];

const Profile = () => {
  const navigate = useNavigate();

  // Form state
  const [form, setForm] = useState({
    name: '',
    age: '',
    height: '',
    weight: '',
    goal: 'Muscle Gain',
    experience: 'Beginner',
    daysPerWeek: 4,
    equipment: ['Full Gym'],
    diet: 'No Preference',
    dietaryRestrictions: ''
  });

  // UI state
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState({ text: '', type: '' });
  const [isExistingUser, setIsExistingUser] = useState(false);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    const userId = localStorage.getItem('arc_user_id');

    if (!userId) {
      setLoading(false);
      return;
    }

    try {
      const user = await getUserById(userId);
      setForm({
        name: user.name || '',
        age: user.age !== undefined && user.age !== null ? user.age : '',
        height: user.height !== undefined && user.height !== null ? user.height : '',
        weight: user.weight !== undefined && user.weight !== null ? user.weight : '',
        goal: user.goal || 'Muscle Gain',
        experience: user.experience || 'Beginner',
        daysPerWeek: user.daysPerWeek || 4,
        equipment: Array.isArray(user.equipment) && user.equipment.length > 0 ? user.equipment : ['Full Gym'],
        diet: user.diet || 'No Preference',
        dietaryRestrictions: user.dietaryRestrictions || ''
      });
      setIsExistingUser(true);
    } catch (err) {
      console.warn('Stored user profile not found, clearing stale ID:', err.message);
      localStorage.removeItem('arc_user_id');
      setIsExistingUser(false);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));

    if (errors[name]) {
      setErrors(prev => {
        const updated = { ...prev };
        delete updated[name];
        return updated;
      });
    }
  };

  const handleEquipmentToggle = (item) => {
    setForm(prev => {
      const exists = prev.equipment.includes(item);
      const equipment = exists
        ? prev.equipment.filter(e => e !== item)
        : [...prev.equipment, item];
      return { ...prev, equipment };
    });
  };

  const validate = () => {
    const newErrors = {};

    if (!form.name.trim()) {
      newErrors.name = 'Full name is required';
    } else if (form.name.trim().length > 60) {
      newErrors.name = 'Name must be under 60 characters';
    }

    if (form.age !== '' && form.age !== undefined) {
      const age = Number(form.age);
      if (isNaN(age) || age < 13 || age > 120) {
        newErrors.age = 'Age must be between 13 and 120 years';
      }
    }

    if (form.height !== '' && form.height !== undefined) {
      const height = Number(form.height);
      if (isNaN(height) || height < 50 || height > 300) {
        newErrors.height = 'Height must be between 50 and 300 cm';
      }
    }

    if (form.weight !== '' && form.weight !== undefined) {
      const weight = Number(form.weight);
      if (isNaN(weight) || weight < 20 || weight > 500) {
        newErrors.weight = 'Weight must be between 20 and 500 kg';
      }
    }

    const days = Number(form.daysPerWeek);
    if (isNaN(days) || days < 1 || days > 7) {
      newErrors.daysPerWeek = 'Training frequency must be between 1 and 7 days/week';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ text: '', type: '' });

    if (!validate()) {
      setMessage({ text: 'Please correct the highlighted errors before saving.', type: 'error' });
      return;
    }

    setSaving(true);

    try {
      const data = {
        name: form.name.trim(),
        age: form.age ? Number(form.age) : undefined,
        height: form.height ? Number(form.height) : undefined,
        weight: form.weight ? Number(form.weight) : undefined,
        goal: form.goal,
        experience: form.experience,
        daysPerWeek: Number(form.daysPerWeek),
        equipment: form.equipment.length > 0 ? form.equipment : ['Standard Gym'],
        diet: form.diet,
        dietaryRestrictions: form.dietaryRestrictions ? form.dietaryRestrictions.trim() : '',
        healthConstraints: form.healthNotes ? {
          injuries: [{ bodyPart: form.healthNotes, description: form.healthNotes }]
        } : undefined
      };

      const userId = localStorage.getItem('arc_user_id');

      if (isExistingUser && userId) {
        await updateUser(userId, data);
        setMessage({ text: 'Profile updated successfully!', type: 'success' });
      } else {
        const newUser = await createUser(data);
        localStorage.setItem('arc_user_id', newUser._id);
        setIsExistingUser(true);
        setMessage({ text: 'Profile created successfully! Head to the dashboard to start.', type: 'success' });
      }
    } catch (err) {
      console.error('Save profile error:', err);
      setMessage({
        text: err.message || 'Failed to save profile. Please check your connection.',
        type: 'error'
      });
    } finally {
      setSaving(false);
      setTimeout(() => {
        setMessage(prev => (prev.type === 'success' ? { text: '', type: '' } : prev));
      }, 4000);
    }
  };


  const handleResetUser = () => {
    if (window.confirm('Reset demo profile session? This will allow you to create a fresh user profile.')) {
      localStorage.removeItem('arc_user_id');
      setIsExistingUser(false);
      setForm({
        name: '',
        age: '',
        height: '',
        weight: '',
        goal: 'Muscle Gain',
        experience: 'Beginner',
        daysPerWeek: 4,
        equipment: ['Full Gym'],
        diet: 'No Preference',
        dietaryRestrictions: ''
      });
      setMessage({ text: 'Session reset. Ready to create a new profile.', type: 'success' });
    }
  };

  if (loading) {
    return (
      <div className="profile-container">
        <div className="profile-loading-skeleton">
          <div className="skeleton-line lg"></div>
          <div className="skeleton-box"></div>
          <div className="skeleton-box"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-container">
      {/* Header */}
      <div className="profile-header-card">
        <div className="profile-header-left">
          <div className="profile-avatar-large">
            {form.name ? form.name.charAt(0).toUpperCase() : '👤'}
          </div>
          <div>
            <h1>{isExistingUser ? 'Your Fitness Profile' : 'Create Your Arc Profile'}</h1>
            <p className="profile-subtitle">
              {isExistingUser
                ? 'Your stats personalize workout volume, RAG knowledge retrieval, and AI coaching.'
                : 'Set up your physical metrics and goals to unlock tailored workout and nutrition AI.'}
            </p>
          </div>
        </div>

        {isExistingUser && (
          <button type="button" className="reset-session-btn" onClick={handleResetUser}>
            Switch User
          </button>
        )}
      </div>

      {/* Status / Alert Message */}
      {message.text && (
        <div className={`profile-banner ${message.type}`}>
          <span className="banner-icon">{message.type === 'success' ? '✓' : '⚠️'}</span>
          <span>{message.text}</span>
        </div>
      )}

      <form className="profile-form-grid" onSubmit={handleSubmit} noValidate>
        {/* Section 1: Basic Physical Metrics */}
        <section className="profile-card-section">
          <div className="section-head">
            <span className="section-icon">📐</span>
            <div>
              <h2>Physical Metrics</h2>
              <p>Used to calculate caloric targets, strength benchmarks, and volume.</p>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="name">Full Name <span className="req">*</span></label>
            <input
              id="name"
              name="name"
              type="text"
              required
              value={form.name}
              onChange={handleChange}
              placeholder="e.g. Alex Mercer"
              className={errors.name ? 'input-field error' : 'input-field'}
            />
            {errors.name && <span className="field-error-msg">{errors.name}</span>}
          </div>

          <div className="metrics-triad">
            <div className="form-group">
              <label htmlFor="age">Age</label>
              <div className="input-with-unit">
                <input
                  id="age"
                  name="age"
                  type="number"
                  min="13"
                  max="120"
                  value={form.age}
                  onChange={handleChange}
                  placeholder="26"
                  className={errors.age ? 'input-field error' : 'input-field'}
                />
                <span className="unit-label">yrs</span>
              </div>
              {errors.age && <span className="field-error-msg">{errors.age}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="height">Height</label>
              <div className="input-with-unit">
                <input
                  id="height"
                  name="height"
                  type="number"
                  min="50"
                  max="300"
                  value={form.height}
                  onChange={handleChange}
                  placeholder="178"
                  className={errors.height ? 'input-field error' : 'input-field'}
                />
                <span className="unit-label">cm</span>
              </div>
              {errors.height && <span className="field-error-msg">{errors.height}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="weight">Weight</label>
              <div className="input-with-unit">
                <input
                  id="weight"
                  name="weight"
                  type="number"
                  step="0.1"
                  min="20"
                  max="500"
                  value={form.weight}
                  onChange={handleChange}
                  placeholder="75.0"
                  className={errors.weight ? 'input-field error' : 'input-field'}
                />
                <span className="unit-label">kg</span>
              </div>
              {errors.weight && <span className="field-error-msg">{errors.weight}</span>}
            </div>
          </div>
        </section>

        {/* Section 2: Goals & Training Split */}
        <section className="profile-card-section">
          <div className="section-head">
            <span className="section-icon">🎯</span>
            <div>
              <h2>Training & Goals</h2>
              <p>Shapes your AI workout split, progressive overload cues, and exercise selection.</p>
            </div>
          </div>

          <div className="form-row-pair">
            <div className="form-group">
              <label htmlFor="goal">Primary Fitness Goal</label>
              <select id="goal" name="goal" value={form.goal} onChange={handleChange} className="select-field">
                {GOALS.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="experience">Experience Level</label>
              <select id="experience" name="experience" value={form.experience} onChange={handleChange} className="select-field">
                {EXPERIENCE_LEVELS.map(e => <option key={e} value={e}>{e}</option>)}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="daysPerWeek">Training Frequency</label>
            <div className="days-selector-bar">
              {[2, 3, 4, 5, 6].map(days => (
                <button
                  type="button"
                  key={days}
                  className={`day-pick-btn ${Number(form.daysPerWeek) === days ? 'active' : ''}`}
                  onClick={() => setForm(prev => ({ ...prev, daysPerWeek: days }))}
                >
                  {days} Days / Week
                </button>
              ))}
            </div>
            {errors.daysPerWeek && <span className="field-error-msg">{errors.daysPerWeek}</span>}
          </div>

          <div className="form-group">
            <label>Available Equipment</label>
            <div className="equipment-chips-grid">
              {EQUIPMENT_OPTIONS.map(item => {
                const selected = form.equipment.includes(item);
                return (
                  <button
                    type="button"
                    key={item}
                    className={`equipment-chip ${selected ? 'selected' : ''}`}
                    onClick={() => handleEquipmentToggle(item)}
                  >
                    <span className="chip-check">{selected ? '✓' : '+'}</span>
                    <span>{item}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 3: Nutrition Preferences */}
        <section className="profile-card-section">
          <div className="section-head">
            <span className="section-icon">🥗</span>
            <div>
              <h2>Nutrition & Diet</h2>
              <p>Grounds Arc's dietary recommendations and macronutrient ratios.</p>
            </div>
          </div>

          <div className="form-row-pair">
            <div className="form-group">
              <label htmlFor="diet">Dietary Pattern</label>
              <select id="diet" name="diet" value={form.diet} onChange={handleChange} className="select-field">
                {DIET_OPTIONS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="dietaryRestrictions">Restrictions / Allergies (optional)</label>
              <input
                id="dietaryRestrictions"
                name="dietaryRestrictions"
                type="text"
                value={form.dietaryRestrictions}
                onChange={handleChange}
                placeholder="e.g. Gluten-free, Lactose intolerant"
                className="input-field"
              />
            </div>
          </div>
        </section>

        {/* Section 4: Health & Safety Constraints (Feature 16) */}
        <section className="profile-card-section health-safety-section">
          <div className="section-head">
            <span className="section-icon">🛡️</span>
            <div>
              <h2>Health & Safety Constraints</h2>
              <p>Disclose physical limitations. Arc automatically substitutes contraindicated exercises to keep you safe.</p>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="injuries">Injuries & Joint Limitations</label>
            <input
              id="injuries"
              type="text"
              className="input-field"
              placeholder="e.g. Lower back herniation L4-L5, Shoulder impingement, Patellar tendinitis"
              value={form.healthNotes || ''}
              onChange={(e) => setForm(prev => ({ ...prev, healthNotes: e.target.value }))}
            />
            <span className="health-hint">
              Arc's Safety Constraint Engine automatically flags and substitutes high-risk exercises (e.g. heavy axial squats or overhead pressing).
            </span>
          </div>
        </section>


        {/* Submit Actions */}
        <div className="profile-actions-bar">
          <button type="submit" className="save-profile-btn" disabled={saving}>
            {saving ? (
              <span className="btn-loading-flex">
                <span className="spinner-mini"></span>
                <span>Saving Profile...</span>
              </span>
            ) : (
              <span>{isExistingUser ? '✓ Update Profile' : '⚡ Save & Continue'}</span>
            )}
          </button>

          {isExistingUser && (
            <button
              type="button"
              className="view-dashboard-btn"
              onClick={() => navigate('/dashboard')}
            >
              Go to Dashboard →
            </button>
          )}
        </div>
      </form>
    </div>
  );
};

export default Profile;

