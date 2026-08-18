import React, { useState, useEffect } from 'react';
import { getUserById, createUser, updateUser } from '../services/api';
import './Profile.css';

/**
 * Profile Page — Day 2
 *
 * Allows the user to create or edit their fitness profile.
 *
 * Demo User System (temporary — will be replaced by authentication later):
 * - When the user creates a profile, the returned MongoDB _id is saved to localStorage.
 * - On subsequent visits, the stored _id is used to load the existing profile.
 * - This avoids building a full auth system during the early sprint days.
 */

const GOALS = ['Muscle Gain', 'Fat Loss', 'Maintenance', 'Strength', 'General Fitness'];
const EXPERIENCE_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const EQUIPMENT_OPTIONS = ['Full Gym', 'Dumbbells Only', 'Bodyweight', 'Resistance Bands', 'Home Gym'];
const DIET_OPTIONS = ['No Preference', 'Vegetarian', 'Vegan', 'Keto', 'Paleo', 'Mediterranean'];

const Profile = () => {
  // Form state
  const [form, setForm] = useState({
    name: '',
    age: '',
    height: '',
    weight: '',
    goal: 'General Fitness',
    experience: 'Beginner',
    daysPerWeek: 3,
    equipment: [],
    diet: 'No Preference',
    dietaryRestrictions: ''
  });

  // UI state
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState({ text: '', type: '' }); // type: 'success' or 'error'
  const [isExistingUser, setIsExistingUser] = useState(false);

  // Load existing profile on mount
  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    const userId = localStorage.getItem('arc_user_id');

    if (!userId) {
      // No existing user — show empty form for profile creation
      setLoading(false);
      return;
    }

    try {
      const user = await getUserById(userId);
      setForm({
        name: user.name || '',
        age: user.age || '',
        height: user.height || '',
        weight: user.weight || '',
        goal: user.goal || 'General Fitness',
        experience: user.experience || 'Beginner',
        daysPerWeek: user.daysPerWeek || 3,
        equipment: user.equipment || [],
        diet: user.diet || 'No Preference',
        dietaryRestrictions: user.dietaryRestrictions || ''
      });
      setIsExistingUser(true);
    } catch (err) {
      // If user not found (e.g., deleted from DB), clear the stored ID
      localStorage.removeItem('arc_user_id');
      console.error('Failed to load profile:', err.message);
    }

    setLoading(false);
  };

  // Handle text/number/select input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));

    // Clear field error when user starts typing
    if (errors[name]) {
      setErrors(prev => {
        const updated = { ...prev };
        delete updated[name];
        return updated;
      });
    }
  };

  // Handle equipment checkbox changes
  const handleEquipmentChange = (item) => {
    setForm(prev => {
      const equipment = prev.equipment.includes(item)
        ? prev.equipment.filter(e => e !== item)
        : [...prev.equipment, item];
      return { ...prev, equipment };
    });
  };

  // Frontend validation
  const validate = () => {
    const newErrors = {};

    if (!form.name.trim()) {
      newErrors.name = 'Name is required';
    }

    if (form.age !== '' && form.age !== undefined) {
      const age = Number(form.age);
      if (isNaN(age) || age < 13 || age > 120) {
        newErrors.age = 'Age must be between 13 and 120';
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
      newErrors.daysPerWeek = 'Training days must be between 1 and 7';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Submit form
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Clear previous messages
    setMessage({ text: '', type: '' });

    // Validate
    if (!validate()) {
      return;
    }

    setSaving(true);

    try {
      // Prepare data — convert string numbers to actual numbers
      const data = {
        ...form,
        age: form.age ? Number(form.age) : undefined,
        height: form.height ? Number(form.height) : undefined,
        weight: form.weight ? Number(form.weight) : undefined,
        daysPerWeek: Number(form.daysPerWeek)
      };

      let savedUser;
      const userId = localStorage.getItem('arc_user_id');

      if (isExistingUser && userId) {
        // Update existing user
        savedUser = await updateUser(userId, data);
        setMessage({ text: 'Profile updated successfully!', type: 'success' });
      } else {
        // Create new user
        savedUser = await createUser(data);
        localStorage.setItem('arc_user_id', savedUser._id);
        setIsExistingUser(true);
        setMessage({ text: 'Profile created successfully!', type: 'success' });
      }
    } catch (err) {
      setMessage({
        text: err.message || 'Failed to save profile. Please try again.',
        type: 'error'
      });
    }

    setSaving(false);

    // Auto-clear success message after 3 seconds
    setTimeout(() => setMessage({ text: '', type: '' }), 4000);
  };

  if (loading) {
    return (
      <div className="profile-container">
        <div className="profile-loading">Loading profile...</div>
      </div>
    );
  }

  return (
    <div className="profile-container">
      <div className="profile-header">
        <h1>{isExistingUser ? 'Edit Profile' : 'Create Profile'}</h1>
        {!isExistingUser && (
          <p className="profile-subtitle">Set up your fitness profile to get started with Arc.</p>
        )}
      </div>

      {/* Status message */}
      {message.text && (
        <div className={`profile-message ${message.type}`}>
          {message.text}
        </div>
      )}

      <form className="profile-form" onSubmit={handleSubmit}>
        {/* Basic Information */}
        <section className="form-section">
          <h2>Basic Information</h2>

          <div className="form-group">
            <label htmlFor="name">Name *</label>
            <input
              id="name"
              name="name"
              type="text"
              value={form.name}
              onChange={handleChange}
              placeholder="Enter your name"
              className={errors.name ? 'input-error' : ''}
            />
            {errors.name && <span className="error-text">{errors.name}</span>}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="age">Age</label>
              <input
                id="age"
                name="age"
                type="number"
                value={form.age}
                onChange={handleChange}
                placeholder="Years"
                className={errors.age ? 'input-error' : ''}
              />
              {errors.age && <span className="error-text">{errors.age}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="height">Height (cm)</label>
              <input
                id="height"
                name="height"
                type="number"
                value={form.height}
                onChange={handleChange}
                placeholder="e.g. 175"
                className={errors.height ? 'input-error' : ''}
              />
              {errors.height && <span className="error-text">{errors.height}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="weight">Weight (kg)</label>
              <input
                id="weight"
                name="weight"
                type="number"
                value={form.weight}
                onChange={handleChange}
                placeholder="e.g. 70"
                className={errors.weight ? 'input-error' : ''}
              />
              {errors.weight && <span className="error-text">{errors.weight}</span>}
            </div>
          </div>
        </section>

        {/* Fitness Information */}
        <section className="form-section">
          <h2>Fitness Information</h2>

          <div className="form-group">
            <label htmlFor="goal">Primary Goal</label>
            <select id="goal" name="goal" value={form.goal} onChange={handleChange}>
              {GOALS.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="experience">Experience Level</label>
            <select id="experience" name="experience" value={form.experience} onChange={handleChange}>
              {EXPERIENCE_LEVELS.map(e => <option key={e} value={e}>{e}</option>)}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="daysPerWeek">Training Days per Week</label>
            <input
              id="daysPerWeek"
              name="daysPerWeek"
              type="number"
              min="1"
              max="7"
              value={form.daysPerWeek}
              onChange={handleChange}
              className={errors.daysPerWeek ? 'input-error' : ''}
            />
            {errors.daysPerWeek && <span className="error-text">{errors.daysPerWeek}</span>}
          </div>

          <div className="form-group">
            <label>Available Equipment</label>
            <div className="checkbox-group">
              {EQUIPMENT_OPTIONS.map(item => (
                <label key={item} className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={form.equipment.includes(item)}
                    onChange={() => handleEquipmentChange(item)}
                  />
                  {item}
                </label>
              ))}
            </div>
          </div>
        </section>

        {/* Nutrition Information */}
        <section className="form-section">
          <h2>Nutrition</h2>

          <div className="form-group">
            <label htmlFor="diet">Dietary Preference</label>
            <select id="diet" name="diet" value={form.diet} onChange={handleChange}>
              {DIET_OPTIONS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="dietaryRestrictions">Dietary Restrictions (optional)</label>
            <input
              id="dietaryRestrictions"
              name="dietaryRestrictions"
              type="text"
              value={form.dietaryRestrictions}
              onChange={handleChange}
              placeholder="e.g. Gluten-free, Lactose intolerant"
            />
          </div>
        </section>

        <button type="submit" className="save-btn" disabled={saving}>
          {saving ? 'Saving...' : (isExistingUser ? 'Update Profile' : 'Create Profile')}
        </button>
      </form>
    </div>
  );
};

export default Profile;
