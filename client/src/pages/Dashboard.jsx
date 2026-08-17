import React, { useEffect, useState } from 'react';
import StatusBadge from '../components/StatusBadge';
import { checkHealth } from '../services/api';
import './Dashboard.css';

const Dashboard = () => {
  const [status, setStatus] = useState('Checking...');

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        await checkHealth();
        setStatus('Connected');
      } catch (err) {
        setStatus('Disconnected');
      }
    };
    fetchStatus();
  }, []);

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <h1>Dashboard</h1>
        <StatusBadge status={status} />
      </div>
      
      <div className="dashboard-grid">
        <div className="dash-card">
          <h3>User Info</h3>
          <p className="placeholder-text">Welcome back, Athlete!</p>
        </div>
        
        <div className="dash-card">
          <h3>Current Goal</h3>
          <p className="placeholder-text">Build Muscle & Strength</p>
        </div>
        
        <div className="dash-card">
          <h3>Today's Workout</h3>
          <p className="placeholder-text">Push Day (Chest, Shoulders, Triceps)</p>
        </div>
        
        <div className="dash-card">
          <h3>Nutrition</h3>
          <p className="placeholder-text">Protein: 150g | Carbs: 200g | Fat: 65g</p>
        </div>
        
        <div className="dash-card">
          <h3>Progress</h3>
          <p className="placeholder-text">+2 lbs Muscle Mass this month</p>
        </div>
        
        <div className="dash-card highlight-card">
          <h3>AI Coach Insights</h3>
          <p className="placeholder-text">"You've been consistent! Let's increase the intensity today."</p>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
