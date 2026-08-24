import React, { useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { getUserById, logoutUser, getAuthToken } from '../services/api';
import { useToast } from '../context/ToastContext';
import './Navbar.css';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [userName, setUserName] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('arc_theme') || 'dark');
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('arc_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    setIsOpen(false);

    const token = getAuthToken();
    const userId = localStorage.getItem('arc_user_id');

    if (token && userId) {
      setIsAuthenticated(true);
      getUserById(userId)
        .then(user => {
          if (user && (user.name || user.username)) {
            setUserName(user.name || user.username);
          }
        })
        .catch(() => {
          setUserName('');
        });
    } else {
      setIsAuthenticated(false);
      setUserName('');
    }
  }, [location.pathname]);

  const handleLogout = async () => {
    setIsOpen(false);
    await logoutUser();
    localStorage.removeItem('arc_user_id');
    setIsAuthenticated(false);
    setUserName('');
    toast.info('Logged out successfully.');
    navigate('/', { replace: true });
  };

  const toggleMenu = () => setIsOpen(!isOpen);

  return (
    <header className="navbar-header">
      <div className="navbar-container">
        <NavLink to={isAuthenticated ? '/dashboard' : '/'} className="navbar-logo">
          <span className="logo-wordmark">ARC</span>
        </NavLink>

        {isAuthenticated ? (
          <nav className={`nav-menu ${isOpen ? 'active' : ''}`}>
            <NavLink 
              to="/dashboard" 
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setIsOpen(false)}
            >
              Dashboard
            </NavLink>

            <NavLink 
              to="/coach" 
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setIsOpen(false)}
            >
              Coach
            </NavLink>

            <NavLink 
              to="/workout" 
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setIsOpen(false)}
            >
              Workout
            </NavLink>

            <NavLink 
              to="/routines" 
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setIsOpen(false)}
            >
              Routines
            </NavLink>

            <NavLink 
              to="/exercises" 
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setIsOpen(false)}
            >
              Exercises
            </NavLink>

            <NavLink 
              to="/progress" 
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setIsOpen(false)}
            >
              Progress
            </NavLink>

            <NavLink 
              to="/nutrition" 
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setIsOpen(false)}
            >
              Nutrition
            </NavLink>

            <NavLink 
              to="/profile" 
              className={({ isActive }) => `nav-link profile-link ${isActive ? 'active' : ''}`}
              onClick={() => setIsOpen(false)}
            >
              {userName ? (
                <span className="user-nav-chip">
                  <span className="user-avatar-initial">{userName.charAt(0).toUpperCase()}</span>
                  <span className="user-nav-name">{userName}</span>
                </span>
              ) : (
                'Profile'
              )}
            </NavLink>

            <button
              type="button"
              className="nav-link logout-nav-btn"
              onClick={handleLogout}
            >
              Log out
            </button>
          </nav>
        ) : (
          <nav className={`nav-menu ${isOpen ? 'active' : ''}`}>
            <NavLink 
              to="/auth" 
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setIsOpen(false)}
            >
              Log In
            </NavLink>
            <NavLink 
              to="/auth?mode=signup" 
              className="btn btn-primary btn-sm"
              onClick={() => setIsOpen(false)}
            >
              Get Started
            </NavLink>
          </nav>
        )}

        <div className="navbar-right-actions">
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={toggleTheme}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
            aria-label="Toggle visual theme"
          >
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>

          {isAuthenticated && (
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
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
