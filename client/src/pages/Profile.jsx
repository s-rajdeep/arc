import React from 'react';
import './Profile.css';

const Profile = () => {
  return (
    <div className="profile-container">
      <div className="profile-header">
        <h1>Your Profile</h1>
        <span className="coming-soon-badge">Coming Soon</span>
      </div>
      
      <div className="profile-content">
        <form className="profile-form">
          <div className="form-group">
            <label>Name</label>
            <input type="text" placeholder="Enter your name" disabled />
          </div>
          
          <div className="form-row">
            <div className="form-group">
              <label>Age</label>
              <input type="number" placeholder="Years" disabled />
            </div>
            <div className="form-group">
              <label>Height</label>
              <input type="text" placeholder="cm/in" disabled />
            </div>
            <div className="form-group">
              <label>Weight</label>
              <input type="text" placeholder="kg/lbs" disabled />
            </div>
          </div>
          
          <div className="form-group">
            <label>Primary Goal</label>
            <select disabled>
              <option>Build Muscle</option>
              <option>Lose Fat</option>
              <option>Improve Endurance</option>
              <option>Maintain Health</option>
            </select>
          </div>
          
          <div className="form-group">
            <label>Experience Level</label>
            <select disabled>
              <option>Beginner</option>
              <option>Intermediate</option>
              <option>Advanced</option>
            </select>
          </div>

          <div className="form-group">
            <label>Days per Week</label>
            <input type="number" placeholder="e.g. 4" disabled />
          </div>
          
          <div className="form-group">
            <label>Available Equipment</label>
            <div className="checkbox-group">
              <label><input type="checkbox" disabled /> Full Gym</label>
              <label><input type="checkbox" disabled /> Dumbbells Only</label>
              <label><input type="checkbox" disabled /> Bodyweight</label>
            </div>
          </div>

          <div className="form-group">
            <label>Dietary Preferences</label>
            <select disabled>
              <option>No Restrictions</option>
              <option>Vegetarian</option>
              <option>Vegan</option>
              <option>Keto</option>
            </select>
          </div>
          
          <button type="button" className="save-btn" disabled>Save Profile</button>
        </form>
      </div>
    </div>
  );
};

export default Profile;
