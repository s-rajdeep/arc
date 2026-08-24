import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAuthToken } from '../services/api';
import './Home.css';

const Home = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // If user is already authenticated, go straight to dashboard
    if (getAuthToken() && localStorage.getItem('arc_user_id')) {
      navigate('/dashboard', { replace: true });
    }
  }, [navigate]);

  return (
    <div className="landing-page">
      <div className="landing-container">
        <header className="landing-hero">
          <div className="landing-brand-tag">ARC FITNESS</div>
          <h1 className="landing-headline">
            Train smarter.<br />
            Track everything.<br />
            <span className="landing-accent-text">Adapt as you progress.</span>
          </h1>
          <p className="landing-subtext">
            Individualized training programs, progressive overload tracking, and nutrition targets designed to help you build strength consistently.
          </p>

          <div className="landing-cta-group">
            <button
              className="btn btn-primary btn-landing"
              onClick={() => navigate('/auth?mode=signup')}
            >
              Create Account
            </button>
            <button
              className="btn btn-secondary btn-landing"
              onClick={() => navigate('/auth')}
            >
              Log In
            </button>
          </div>
        </header>

        <section className="landing-pillars">
          <div className="pillar-item">
            <span className="pillar-index">01</span>
            <h3>Structured Splits</h3>
            <p>Full body, upper/lower, and push-pull-legs routines built around your frequency and equipment.</p>
          </div>
          <div className="pillar-item">
            <span className="pillar-index">02</span>
            <h3>Performance Tracking</h3>
            <p>Live workout logger with automated set logging, personal records, and volume tracking.</p>
          </div>
          <div className="pillar-item">
            <span className="pillar-index">03</span>
            <h3>Evidence Nutrition</h3>
            <p>Macronutrient calculations, daily meal logs, and cafeteria food optimization.</p>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Home;
