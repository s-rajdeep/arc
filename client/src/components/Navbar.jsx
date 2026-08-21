import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import './Navbar.css';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);

  const toggleMenu = () => setIsOpen(!isOpen);

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <NavLink to="/" className="navbar-logo">
          Arc
        </NavLink>

        <div className="menu-icon" onClick={toggleMenu}>
          <div className={isOpen ? 'line active' : 'line'}></div>
          <div className={isOpen ? 'line active' : 'line'}></div>
          <div className={isOpen ? 'line active' : 'line'}></div>
        </div>

        <ul className={isOpen ? 'nav-menu active' : 'nav-menu'}>
          <li className="nav-item">
            <NavLink to="/" className="nav-links" onClick={() => setIsOpen(false)}>Home</NavLink>
          </li>
          <li className="nav-item">
            <NavLink to="/dashboard" className="nav-links" onClick={() => setIsOpen(false)}>Dashboard</NavLink>
          </li>
          <li className="nav-item">
            <NavLink to="/profile" className="nav-links" onClick={() => setIsOpen(false)}>Profile</NavLink>
          </li>
          <li className="nav-item">
            <NavLink to="/workout" className="nav-links" onClick={() => setIsOpen(false)}>Workout</NavLink>
          </li>
          <li className="nav-item">
            <NavLink to="/coach" className="nav-links" onClick={() => setIsOpen(false)}>AI Coach</NavLink>
          </li>
          <li className="nav-item">
            <NavLink to="/progress" className="nav-links" onClick={() => setIsOpen(false)}>Progress</NavLink>
          </li>
        </ul>
      </div>
    </nav>
  );
};

export default Navbar;
