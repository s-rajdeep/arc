import React from 'react';
import './Coach.css';

const Coach = () => {
  return (
    <div className="coach-container">
      <div className="coach-header">
        <h1>AI Coach</h1>
        <span className="coming-soon-badge">Coming Soon</span>
      </div>
      
      <div className="coach-description">
        <p>Your personal AI trainer is currently in training. Soon, you'll be able to:</p>
        <ul>
          <li>Ask for personalized workout adjustments</li>
          <li>Get instant form feedback and tips</li>
          <li>Receive daily nutrition recommendations</li>
          <li>Analyze your progress through conversational AI</li>
        </ul>
      </div>
      
      <div className="chat-interface-placeholder">
        <div className="chat-messages">
          <div className="message ai-message">
            <div className="avatar">AI</div>
            <div className="bubble">Hello! I'm Arc, your AI fitness coach. I'm currently getting ready to help you crush your goals. Check back soon!</div>
          </div>
        </div>
        <div className="chat-input">
          <input type="text" placeholder="Type your message..." disabled />
          <button disabled>Send</button>
        </div>
      </div>
    </div>
  );
};

export default Coach;
