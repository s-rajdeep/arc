import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getUserById, createUser, updateUser, updateHealthConstraints } from '../services/api';
import { useToast } from '../context/ToastContext';
import './Profile.css';

const GOALS = ['Muscle Gain', 'Fat Loss', 'Maintenance', 'Strength', 'General Fitness'];
const EXPERIENCE_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const EQUIPMENT_OPTIONS = ['Full Gym', 'Dumbbells Only', 'Barbells & Plates', 'Bodyweight', 'Resistance Bands', 'Home Gym', 'Cables & Machines'];
const DIET_OPTIONS = ['No Preference', 'Vegetarian', 'Vegan', 'Keto', 'Paleo', 'Mediterranean', 'High Protein'];
const COMMON_INJURIES = ['Lower Back', 'Shoulder', 'Knee', 'Wrist', 'Neck', 'Elbow', 'Ankle'];

const Profile = () => {
  const navigate = useNavigate();
  const toast = useToast();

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
    dietaryRestrictions: '',
    injuries: [],
    medicalConditions: '',
    doctorClearance: true
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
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
      const injuriesList = user.healthConstraints?.injuries?.map(i => i.bodyPart) || [];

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
        dietaryRestrictions: user.dietaryRestrictions || '',
        injuries: injuriesList,
        medicalConditions: user.healthConstraints?.medicalConditions?.join(', ') || '',
        doctorClearance: user.healthConstraints?.doctorClearance !== false
      });
      setIsExistingUser(true);
    } catch (err) {
      console.warn('Stored user profile not found:', err.message);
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
      return { ...prev, equipment: equipment.length > 0 ? equipment : ['Bodyweight'] };
    });
  };

  const handleInjuryToggle = (part) => {
    setForm(prev => {
      const exists = prev.injuries.includes(part);
      const injuries = exists
        ? prev.injuries.filter(p => p !== part)
        : [...prev.injuries, part];
      return { ...prev, injuries };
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

    if (!validate()) {
      toast.error('Please correct the highlighted errors before saving.');
      return;
    }

    setSaving(true);

    try {
      const medicalList = form.medicalConditions
        ? form.medicalConditions.split(',').map(s => s.trim()).filter(Boolean)
        : [];

      const healthConstraints = {
        injuries: form.injuries.map(part => ({ bodyPart: part, description: `${part} safety constraint` })),
        medicalConditions: medicalList,
        doctorClearance: form.doctorClearance
      };

      const data = {
        name: form.name.trim(),
        age: form.age ? Number(form.age) : undefined,
        height: form.height ? Number(form.height) : undefined,
        weight: form.weight ? Number(form.weight) : undefined,
        goal: form.goal,
        experience: form.experience,
        daysPerWeek: Number(form.daysPerWeek),
        equipment: form.equipment.length > 0 ? form.equipment : ['Full Gym'],
        diet: form.diet,
        dietaryRestrictions: form.dietaryRestrictions ? form.dietaryRestrictions.trim() : '',
        healthConstraints
      };

      const userId = localStorage.getItem('arc_user_id');

      if (isExistingUser && userId) {
        await updateUser(userId, data);
        toast.success('Profile updated successfully.');
      } else {
        const newUser = await createUser(data);
        localStorage.setItem('arc_user_id', newUser._id);
        setIsExistingUser(true);
        toast.success('Profile created successfully.');
      }
    } catch (err) {
      console.error('Save profile error:', err);
      toast.error(err.message || 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="profile-container container">
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-container container">
      {/* Header */}
      <div className="profile-header-card">
        <div className="profile-header-left">
          <div className="profile-avatar-large">
            {form.name ? form.name.charAt(0).toUpperCase() : 'A'}
          </div>
          <div>
            <h1>{isExistingUser ? 'Athlete Profile' : 'Create Profile'}</h1>
            <p className="profile-subtitle">
              Your physical metrics, training goals, and health constraints.
            </p>
          </div>
        </div>
      </div>

      <form className="profile-form-grid" onSubmit={handleSubmit} noValidate>
        {/* Section 1: Basic Physical Metrics */}
        <section className="profile-card-section">
          <div className="section-head">
            <h2>Physical Metrics</h2>
            <p>Used to calculate caloric targets, progressive overload benchmarks, and training volume.</p>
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
              placeholder="e.g. Jane Smith"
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
              <label htmlFor="weight">Current Weight</label>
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
                  placeholder="76.5"
                  className={errors.weight ? 'input-field error' : 'input-field'}
                />
                <span className="unit-label">kg</span>
              </div>
              {errors.weight && <span className="field-error-msg">{errors.weight}</span>}
            </div>
          </div>
        </section>

        {/* Section 2: Training Goals & Experience */}
        <section className="profile-card-section">
          <div className="section-head">
            <h2>Training Objectives</h2>
            <p>Determines rep schemes, periodization style, and recovery guidelines.</p>
          </div>

          <div className="form-group">
            <label>Primary Goal</label>
            <div className="goal-options-grid">
              {GOALS.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`option-btn ${form.goal === g ? 'active' : ''}`}
                  onClick={() => setForm(prev => ({ ...prev, goal: g }))}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Experience Level</label>
            <div className="goal-options-grid three-col">
              {EXPERIENCE_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={`option-btn ${form.experience === lvl ? 'active' : ''}`}
                  onClick={() => setForm(prev => ({ ...prev, experience: lvl }))}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="daysPerWeek">Training Frequency: {form.daysPerWeek} days/week</label>
            <input
              id="daysPerWeek"
              name="daysPerWeek"
              type="range"
              min="1"
              max="7"
              value={form.daysPerWeek}
              onChange={handleChange}
              className="range-slider"
            />
            <div className="slider-ticks">
              <span>1d</span>
              <span>2d</span>
              <span>3d</span>
              <span>4d</span>
              <span>5d</span>
              <span>6d</span>
              <span>7d</span>
            </div>
          </div>
        </section>

        {/* Section 3: Available Equipment */}
        <section className="profile-card-section">
          <div className="section-head">
            <h2>Available Equipment</h2>
            <p>Select all training equipment accessible to you.</p>
          </div>

          <div className="equipment-chips-grid">
            {EQUIPMENT_OPTIONS.map((item) => {
              const isSelected = form.equipment.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  className={`equipment-chip ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleEquipmentToggle(item)}
                >
                  <span className="chip-check">{isSelected ? '✓' : '+'}</span>
                  <span>{item}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 4: Nutrition & Diet */}
        <section className="profile-card-section">
          <div className="section-head">
            <h2>Dietary Strategy</h2>
            <p>Shapes meal advice, mess assistant choices, and macronutrient targets.</p>
          </div>

          <div className="form-group">
            <label>Dietary Preference</label>
            <div className="diet-options-grid">
              {DIET_OPTIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`option-btn ${form.diet === d ? 'active' : ''}`}
                  onClick={() => setForm(prev => ({ ...prev, diet: d }))}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="dietaryRestrictions">Dietary Restrictions & Allergies</label>
            <input
              id="dietaryRestrictions"
              name="dietaryRestrictions"
              type="text"
              value={form.dietaryRestrictions}
              onChange={handleChange}
              placeholder="e.g. Lactose intolerant, peanut allergy, gluten sensitive"
              className="input-field"
            />
          </div>
        </section>

        {/* Section 5: Health & Safety Constraints */}
        <section className="profile-card-section full-width">
          <div className="section-head">
            <h2>Health & Safety Constraints</h2>
            <p>Exercises loading marked areas are automatically avoided or substituted.</p>
          </div>

          <div className="form-group">
            <label>Active Joint & Muscle Sensitivities</label>
            <div className="equipment-chips-grid">
              {COMMON_INJURIES.map((part) => {
                const isSelected = form.injuries.includes(part);
                return (
                  <button
                    key={part}
                    type="button"
                    className={`equipment-chip ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleInjuryToggle(part)}
                  >
                    <span className="chip-check">{isSelected ? '✓' : '+'}</span>
                    <span>{part}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="medicalConditions">Medical / Health Notes</label>
            <input
              id="medicalConditions"
              name="medicalConditions"
              type="text"
              value={form.medicalConditions}
              onChange={handleChange}
              placeholder="e.g. Lower back stiffness, Shoulder impingement"
              className="input-field"
            />
          </div>
        </section>

        {/* Save Bar */}
        <div className="profile-save-bar full-width">
          <button
            type="submit"
            className="btn btn-primary btn-save"
            disabled={saving}
          >
            {saving ? 'Saving...' : isExistingUser ? 'Save Profile' : 'Create Profile'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default Profile;
