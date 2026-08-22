import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { registerUser, loginUser, setAuthToken } from '../services/api';
import './Auth.css';

export default function Auth() {
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    age: 25,
    gender: 'Male',
    height: 175,
    weight: 75,
    goal: 'Muscle Gain',
    experience: 'Intermediate',
    daysPerWeek: 4,
    diet: 'High Protein'
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      if (isLogin) {
        const res = await loginUser({ email: formData.email, password: formData.password });
        setAuthToken(res.token);
        localStorage.setItem('arc_user_id', res.user._id);
        setSuccess('Logged in successfully! Redirecting...');
        setTimeout(() => navigate('/dashboard'), 600);
      } else {
        const res = await registerUser(formData);
        setAuthToken(res.token);
        localStorage.setItem('arc_user_id', res.user._id);
        setSuccess('Account created successfully! Redirecting...');
        setTimeout(() => navigate('/dashboard'), 600);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-logo">⚡ ARC</div>
          <h1>{isLogin ? 'Welcome Back to Arc' : 'Create Your Arc Account'}</h1>
          <p className="auth-subtitle">
            {isLogin
              ? 'Access your personalized training routines, PR history, and AI coach.'
              : 'Evidence-grounded, safety-aware AI fitness and nutrition coaching.'}
          </p>
        </div>

        {error && <div className="auth-alert error">{error}</div>}
        {success && <div className="auth-alert success">{success}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          {!isLogin && (
            <div className="form-group">
              <label>Full Name</label>
              <input
                type="text"
                name="name"
                required
                placeholder="e.g. Alex Rivera"
                value={formData.name}
                onChange={handleChange}
              />
            </div>
          )}

          <div className="form-group">
            <label>Email Address</label>
            <input
              type="email"
              name="email"
              required
              placeholder="alex@example.com"
              value={formData.email}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              name="password"
              required
              minLength={6}
              placeholder="••••••••"
              value={formData.password}
              onChange={handleChange}
            />
          </div>

          {!isLogin && (
            <div className="auth-metrics-grid">
              <div className="form-group">
                <label>Age (years)</label>
                <input type="number" name="age" min="13" max="120" value={formData.age} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Height (cm)</label>
                <input type="number" name="height" min="50" max="300" value={formData.height} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Weight (kg)</label>
                <input type="number" name="weight" min="20" max="500" value={formData.weight} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Primary Goal</label>
                <select name="goal" value={formData.goal} onChange={handleChange}>
                  <option value="Muscle Gain">Muscle Gain</option>
                  <option value="Fat Loss">Fat Loss</option>
                  <option value="Strength">Strength</option>
                  <option value="General Fitness">General Fitness</option>
                  <option value="Endurance">Endurance</option>
                </select>
              </div>
            </div>
          )}

          <button type="submit" className="auth-submit-btn" disabled={loading}>
            {loading ? 'Processing...' : isLogin ? 'Sign In to Arc' : 'Create Account & Start Coaching'}
          </button>
        </form>

        <div className="auth-footer">
          <button
            type="button"
            className="auth-toggle-btn"
            onClick={() => {
              setIsLogin(!isLogin);
              setError('');
              setSuccess('');
            }}
          >
            {isLogin ? "Don't have an account? Sign Up" : 'Already have an account? Log In'}
          </button>
        </div>
      </div>
    </div>
  );
}
