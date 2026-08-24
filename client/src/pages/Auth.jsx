import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { registerUser, loginUser, setAuthToken, getAuthToken } from '../services/api';
import { useToast } from '../context/ToastContext';
import './Auth.css';

export default function Auth() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    age: 25,
    gender: 'Prefer not to say',
    height: 175,
    weight: 75,
    goal: 'Muscle Gain',
    experience: 'Beginner',
    daysPerWeek: 4,
    diet: 'No Preference'
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    // If user is already authenticated, redirect to dashboard
    if (getAuthToken() && localStorage.getItem('arc_user_id')) {
      navigate('/dashboard', { replace: true });
    }
    // If navigated with ?mode=signup
    const params = new URLSearchParams(location.search);
    if (params.get('mode') === 'signup') {
      setIsLogin(false);
    }
  }, [location.search, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!isLogin) {
      if (formData.password !== formData.confirmPassword) {
        setError('Passwords do not match.');
        toast.error('Passwords do not match.');
        return;
      }
      if (formData.password.length < 6) {
        setError('Password must be at least 6 characters long.');
        toast.error('Password must be at least 6 characters long.');
        return;
      }
      if (!formData.username.trim()) {
        setError('Username is required.');
        toast.error('Username is required.');
        return;
      }
    }

    setLoading(true);

    try {
      if (isLogin) {
        const identifier = formData.username || formData.email;
        if (!identifier.trim()) {
          throw new Error('Please enter your username or email.');
        }
        const res = await loginUser({
          username: identifier.trim(),
          email: identifier.trim(),
          password: formData.password
        });
        setAuthToken(res.token);
        localStorage.setItem('arc_user_id', res.user._id);
        toast.success(`Welcome back, ${res.user.name || res.user.username || 'Athlete'}!`);
        navigate('/dashboard', { replace: true });
      } else {
        const payload = {
          name: formData.name.trim() || formData.username.trim(),
          username: formData.username.trim(),
          email: formData.email.trim() || `${formData.username.trim()}@arcfitness.local`,
          password: formData.password,
          confirmPassword: formData.confirmPassword,
          age: Number(formData.age) || 25,
          gender: formData.gender,
          height: Number(formData.height) || 175,
          weight: Number(formData.weight) || 75,
          goal: formData.goal,
          experience: formData.experience,
          daysPerWeek: Number(formData.daysPerWeek) || 4,
          diet: formData.diet
        };
        const res = await registerUser(payload);
        setAuthToken(res.token);
        localStorage.setItem('arc_user_id', res.user._id);
        toast.success(`Welcome to Arc, ${res.user.name || res.user.username || 'Athlete'}!`);
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      const errMsg = err.message || 'Authentication failed. Please check your credentials.';
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-brand-badge">ARC FITNESS</div>
          <h1>{isLogin ? 'Log In to Arc' : 'Create Account'}</h1>
          <p className="auth-subtitle">
            {isLogin
              ? 'Enter your username and password to access your training center.'
              : 'Set up your baseline metrics and start your tailored progression.'}
          </p>
        </div>

        {error && (
          <div className="auth-alert error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          {isLogin ? (
            <>
              <div className="form-group">
                <label htmlFor="login-identifier">Username or Email</label>
                <input
                  id="login-identifier"
                  type="text"
                  name="username"
                  required
                  autoComplete="username"
                  placeholder="Enter your username or email"
                  value={formData.username}
                  onChange={handleChange}
                  className="auth-input"
                />
              </div>

              <div className="form-group">
                <label htmlFor="login-password">Password</label>
                <div className="password-input-wrapper">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={formData.password}
                    onChange={handleChange}
                    className="auth-input"
                  />
                </div>
                <div className="show-password-toggle">
                  <label htmlFor="login-show-password" className="show-password-label">
                    <input
                      id="login-show-password"
                      type="checkbox"
                      checked={showPassword}
                      onChange={(e) => setShowPassword(e.target.checked)}
                    />
                    <span>Show password</span>
                  </label>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="auth-grid-two">
                <div className="form-group">
                  <label htmlFor="reg-username">Username *</label>
                  <input
                    id="reg-username"
                    type="text"
                    name="username"
                    required
                    autoComplete="username"
                    placeholder="e.g. jsmith"
                    value={formData.username}
                    onChange={handleChange}
                    className="auth-input"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="reg-name">Full Name</label>
                  <input
                    id="reg-name"
                    type="text"
                    name="name"
                    autoComplete="name"
                    placeholder="e.g. Jane Smith"
                    value={formData.name}
                    onChange={handleChange}
                    className="auth-input"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="reg-email">Email Address (optional)</label>
                <input
                  id="reg-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="jane@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  className="auth-input"
                />
              </div>

              <div className="auth-grid-two">
                <div className="form-group">
                  <label htmlFor="reg-password">Password *</label>
                  <input
                    id="reg-password"
                    type="password"
                    name="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                    value={formData.password}
                    onChange={handleChange}
                    className="auth-input"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="reg-confirm-password">Confirm Password *</label>
                  <input
                    id="reg-confirm-password"
                    type="password"
                    name="confirmPassword"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    className="auth-input"
                  />
                </div>
              </div>

              <div className="auth-metrics-grid">
                <div className="form-group">
                  <label htmlFor="reg-age">Age (yrs)</label>
                  <input
                    id="reg-age"
                    type="number"
                    name="age"
                    min="13"
                    max="120"
                    value={formData.age}
                    onChange={handleChange}
                    className="auth-input"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="reg-height">Height (cm)</label>
                  <input
                    id="reg-height"
                    type="number"
                    name="height"
                    min="50"
                    max="300"
                    value={formData.height}
                    onChange={handleChange}
                    className="auth-input"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="reg-weight">Weight (kg)</label>
                  <input
                    id="reg-weight"
                    type="number"
                    name="weight"
                    min="20"
                    max="500"
                    value={formData.weight}
                    onChange={handleChange}
                    className="auth-input"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="reg-goal">Primary Goal</label>
                  <select
                    id="reg-goal"
                    name="goal"
                    value={formData.goal}
                    onChange={handleChange}
                    className="auth-input"
                  >
                    <option value="Muscle Gain">Muscle Gain</option>
                    <option value="Fat Loss">Fat Loss</option>
                    <option value="Strength">Strength</option>
                    <option value="General Fitness">General Fitness</option>
                    <option value="Maintenance">Maintenance</option>
                  </select>
                </div>
              </div>
            </>
          )}

          <button type="submit" className="auth-submit-btn" disabled={loading}>
            {loading ? 'Processing...' : isLogin ? 'Log In' : 'Create Account'}
          </button>
        </form>

        <div className="auth-footer">
          <button
            type="button"
            className="auth-toggle-btn"
            onClick={() => {
              setIsLogin(!isLogin);
              setError('');
            }}
          >
            {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Log in'}
          </button>
        </div>
      </div>
    </div>
  );
}
