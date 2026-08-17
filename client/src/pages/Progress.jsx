import React from 'react';
import './Progress.css';

const Progress = () => {
  return (
    <div className="progress-container">
      <div className="progress-header">
        <h1>Your Progress</h1>
        <span className="coming-soon-badge">Coming Soon</span>
      </div>
      
      <div className="progress-grid">
        <div className="progress-card">
          <h3>Weight Progress</h3>
          <div className="chart-placeholder">
            <span className="placeholder-icon">📈</span>
            <p>Chart data will appear here</p>
          </div>
        </div>
        
        <div className="progress-card">
          <h3>Workout Frequency</h3>
          <div className="chart-placeholder">
            <span className="placeholder-icon">📊</span>
            <p>Activity visualization coming soon</p>
          </div>
        </div>
        
        <div className="progress-card">
          <h3>Strength Progression</h3>
          <div className="chart-placeholder">
            <span className="placeholder-icon">💪</span>
            <p>Volume and PR tracking in development</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Progress;
