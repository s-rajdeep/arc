import React, { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { getUserById } from '../services/api';
import './Navbar.css';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [userName, setUserName] = useState('');
  const [theme, setTheme] = useState(() => localStorage.getItem('arc_theme') || 'dark');
  const location = useLocation();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('arc_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    // Close mobile menu on route change
    setIsOpen(false);

    // Check if user is cached/stored
    const userId = localStorage.getItem('arc_user_id');
    if (userId) {
      getUserById(userId)
        .then(user => {
          if (user && user.name) {
            setUserName(user.name);
          }
        })
        .catch(() => {
          setUserName('');
        });
    } else {
      setUserName('');
    }
  }, [location.pathname]);

  const toggleMenu = () => setIsOpen(!isOpen);


  return (
    <header className="navbar-header">
      <div className="navbar-container">
        <NavLink to="/dashboard" className="navbar-logo">
          <div className="logo-icon-wrapper">
            <span className="logo-bolt">⚡</span>
          </div>
          <div className="logo-text-group">
            <span className="logo-title">ARC</span>
            <span className="logo-tag">AI FITNESS</span>
          </div>
        </NavLink>

        <button 
          className={`menu-toggle ${isOpen ? 'active' : ''}`} 
          onClick={toggleMenu}
          aria-label="Toggle navigation menu"
          aria-expanded={isOpen}
        >
          <span className="toggle-bar"></span>
          <span className="toggle-bar"></span>
          <span className="toggle-bar"></span>
        </button>

        <nav className={`nav-menu ${isOpen ? 'active' : ''}`}>
          <NavLink 
            to="/dashboard" 
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">📊</span>
            <span>Dashboard</span>
          </NavLink>

          <NavLink 
            to="/coach" 
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">🤖</span>
            <span>Coach</span>
          </NavLink>

          <NavLink 
            to="/workout" 
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">🏋️</span>
            <span>Workout</span>
          </NavLink>

          <NavLink 
            to="/routines" 
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">📋</span>
            <span>Routines</span>
          </NavLink>

          <NavLink 
            to="/exercises" 
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">📚</span>
            <span>Exercises</span>
          </NavLink>

          <NavLink 
            to="/progress" 
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">📈</span>
            <span>Progress</span>
          </NavLink>

          <NavLink 
            to="/nutrition" 
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">🥗</span>
            <span>Nutrition</span>
          </NavLink>

          <NavLink 
            to="/profile" 
            className={({ isActive }) => `nav-link profile-link ${isActive ? 'active' : ''}`}
          >
            {userName ? (
              <div className="user-nav-chip">
                <span className="user-avatar-initial">{userName.charAt(0).toUpperCase()}</span>
                <span className="user-nav-name">{userName}</span>
              </div>
            ) : (
              <>
                <span className="nav-icon">👤</span>
                <span>Profile</span>
              </>
            )}
          </NavLink>

          <NavLink 
            to="/auth" 
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">🔐</span>
            <span>Account</span>
          </NavLink>

          <button
            type="button"
            className="theme-toggle-btn"
            onClick={toggleTheme}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
            aria-label="Toggle visual theme"
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </nav>
      </div>
    </header>
  );
};

export default Navbar;



