import React from 'react';
import { useNavigate } from 'react-router-dom';
import './Home.css';

const Home = () => {
  const navigate = useNavigate();

  return (
    <div className="home-container">
      <section className="hero-section">
        <h1 className="hero-title">Arc</h1>
        <p className="hero-tagline">Your AI-powered fitness and nutrition coach</p>
        <button className="cta-button" onClick={() => navigate('/dashboard')}>
          Get Started
        </button>
      </section>

      <section className="features-section">
        <div className="feature-card">
          <h3>AI Coach</h3>
          <p>Personalized insights and guidance to push you further.</p>
        </div>
        <div className="feature-card">
          <h3>Smart Workouts</h3>
          <p>Adaptive routines that evolve with your progress.</p>
        </div>
        <div className="feature-card">
          <h3>Nutrition Tracking</h3>
          <p>Seamless logging and macro optimization.</p>
        </div>
        <div className="feature-card">
          <h3>Progress Analytics</h3>
          <p>Visualize your journey with detailed metrics.</p>
        </div>
      </section>
    </div>
  );
};

export default Home;
