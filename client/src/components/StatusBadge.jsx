import React from 'react';
import './StatusBadge.css';

const StatusBadge = ({ status }) => {
  const isConnected = status === 'Connected';
  
  return (
    <div className={`status-badge ${isConnected ? 'connected' : 'disconnected'}`}>
      <span className="status-dot"></span>
      <span className="status-text">{status}</span>
    </div>
  );
};

export default StatusBadge;
