import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { getUserById, chatWithCoach } from '../services/api';
import './Coach.css';

/**
 * AI Coach Page — Day 4 (RAG-Enhanced)
 * 
 * Provides an interactive, personalized chat interface with Arc AI Coach.
 * Combines structured user profile data with evidence retrieved from Arc's vector knowledge base.
 * Renders grounded answers with transparent, expandable source attributions.
 */

const QUICK_PROMPTS = [
  'What is progressive overload?',
  'How much protein should I aim for daily?',
  'How should I structure my weekly training split?',
  'How long should I rest between heavy sets?'
];

const Coach = () => {
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [inputMessage, setInputMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [isThinking, setIsThinking] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [expandedSources, setExpandedSources] = useState({});
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Load user profile on mount
  useEffect(() => {
    loadUserProfile();
  }, []);

  // Auto-scroll to bottom of conversation
  useEffect(() => {
    scrollToBottom();
  }, [messages, isThinking]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const toggleSources = (messageId) => {
    setExpandedSources(prev => ({
      ...prev,
      [messageId]: !prev[messageId]
    }));
  };

  const loadUserProfile = async () => {
    const userId = localStorage.getItem('arc_user_id');

    if (!userId) {
      setLoadingUser(false);
      setMessages([
        {
          id: 'welcome-generic',
          role: 'assistant',
          text: "Hello! I'm Arc, your AI fitness and nutrition coach. I see you haven't set up a profile yet. Create a profile to unlock personalized coaching grounded in exercise science and tailored to your stats!",
          sources: [],
          timestamp: new Date()
        }
      ]);
      return;
    }

    try {
      const profile = await getUserById(userId);
      setUser(profile);

      // Customized initial greeting based on profile
      const greetingParts = [`Hey ${profile.name}! 👋 I'm Arc, your personal AI fitness and nutrition coach.`];
      
      const profileSummary = [];
      if (profile.goal) profileSummary.push(`Goal: ${profile.goal}`);
      if (profile.weight) profileSummary.push(`${profile.weight} kg`);
      if (profile.daysPerWeek) profileSummary.push(`${profile.daysPerWeek} days/week`);
      if (profile.diet && profile.diet !== 'No Preference') profileSummary.push(`${profile.diet} Diet`);

      if (profileSummary.length > 0) {
        greetingParts.push(`I have your profile loaded (${profileSummary.join(' • ')}).`);
      }

      greetingParts.push("What fitness or nutrition questions can I help you with today?");

      setMessages([
        {
          id: 'welcome-personalized',
          role: 'assistant',
          text: greetingParts.join(' '),
          sources: [],
          timestamp: new Date()
        }
      ]);
    } catch (err) {
      console.error('Failed to load user for coach:', err);
      setMessages([
        {
          id: 'welcome-fallback',
          role: 'assistant',
          text: "Hello! I'm Arc, your AI fitness and nutrition coach. How can I help you with your training or nutrition today?",
          sources: [],
          timestamp: new Date()
        }
      ]);
    } finally {
      setLoadingUser(false);
    }
  };

  const handleSendMessage = async (textToSend) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || isThinking) return;

    setErrorMessage('');
    const userMessageId = `user-${Date.now()}`;
    const newUserMessage = {
      id: userMessageId,
      role: 'user',
      text: text,
      timestamp: new Date()
    };

    // Append user message to conversation
    const updatedMessages = [...messages, newUserMessage];
    setMessages(updatedMessages);
    setInputMessage('');
    setIsThinking(true);

    const userId = localStorage.getItem('arc_user_id');

    if (!userId) {
      setIsThinking(false);
      setErrorMessage('Please create a profile before chatting with Arc.');
      return;
    }

    try {
      // Format recent conversation history for context
      const historyPayload = updatedMessages
        .filter(m => m.id !== 'welcome-generic' && m.id !== 'welcome-fallback')
        .slice(-8)
        .map(m => ({
          role: m.role,
          content: m.text
        }));

      // Call Backend AI Chat API
      const response = await chatWithCoach(userId, text, historyPayload.slice(0, -1));

      if (response && response.success && response.message) {
        const assistantMessageId = `assistant-${Date.now()}`;
        const assistantMessage = {
          id: assistantMessageId,
          role: 'assistant',
          text: response.message,
          sources: Array.isArray(response.sources) ? response.sources : [],
          timestamp: new Date()
        };
        setMessages(prev => [...prev, assistantMessage]);

        // Auto-expand sources by default if available for clear visibility
        if (assistantMessage.sources.length > 0) {
          setExpandedSources(prev => ({ ...prev, [assistantMessageId]: true }));
        }
      } else {
        throw new Error('Unexpected response format from AI service.');
      }
    } catch (error) {
      console.error('AI chat error:', error);
      setErrorMessage(error.message || 'Unable to reach Arc right now. Please try again.');
    } finally {
      setIsThinking(false);
      // Re-focus input on desktop
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleClearChat = () => {
    if (user) {
      setMessages([
        {
          id: `welcome-${Date.now()}`,
          role: 'assistant',
          text: `Chat reset. I'm ready for your next question, ${user.name}!`,
          sources: [],
          timestamp: new Date()
        }
      ]);
    } else {
      setMessages([
        {
          id: `welcome-${Date.now()}`,
          role: 'assistant',
          text: "Chat reset. How can I help you today?",
          sources: [],
          timestamp: new Date()
        }
      ]);
    }
    setErrorMessage('');
    setExpandedSources({});
  };

  // Helper to render formatted AI response paragraphs cleanly
  const renderMessageContent = (text) => {
    return text.split('\n\n').map((paragraph, pIdx) => {
      const lines = paragraph.split('\n');
      return (
        <p key={pIdx} className="message-paragraph">
          {lines.map((line, lIdx) => (
            <React.Fragment key={lIdx}>
              {line}
              {lIdx < lines.length - 1 && <br />}
            </React.Fragment>
          ))}
        </p>
      );
    });
  };

  return (
    <div className="coach-container">
      {/* Coach Top Header */}
      <div className="coach-header">
        <div className="coach-title-area">
          <div className="coach-badge-row">
            <h1>Arc AI Coach</h1>
            <span className="ai-status-pill">
              <span className="status-dot"></span> RAG Online
            </span>
          </div>
          <p className="coach-subtitle">
            Evidence-grounded fitness & nutrition intelligence synthesized with your profile
          </p>
        </div>

        {/* User Context Badge */}
        {user ? (
          <div className="coach-user-profile-badge">
            <div className="user-avatar">{user.name.charAt(0).toUpperCase()}</div>
            <div className="user-profile-info">
              <span className="user-name">{user.name}</span>
              <span className="user-goal-tag">{user.goal || 'Fitness'} • {user.weight ? `${user.weight}kg` : ''}</span>
            </div>
          </div>
        ) : (
          <div className="coach-no-profile-warning">
            <span>No profile active</span>
            <Link to="/profile" className="create-profile-link">Create Profile</Link>
          </div>
        )}
      </div>

      {/* No Profile Callout if user hasn't created one */}
      {!loadingUser && !user && (
        <div className="no-profile-banner">
          <div className="banner-text">
            <strong>Personalize your coaching:</strong> Set up your profile to receive tailored nutrition targets, workout splits, and advice.
          </div>
          <Link to="/profile" className="banner-btn">Set Up Profile</Link>
        </div>
      )}

      {/* Chat Area Container */}
      <div className="chat-interface">
        {/* Messages Feed */}
        <div className="chat-messages-container">
          {messages.map((msg) => (
            <div key={msg.id} className={`chat-message ${msg.role === 'user' ? 'user-message' : 'ai-message'}`}>
              <div className="message-avatar">
                {msg.role === 'user' ? (user?.name?.charAt(0).toUpperCase() || 'U') : '⚡'}
              </div>
              <div className="message-content-wrapper">
                <div className="message-sender-name">
                  {msg.role === 'user' ? (user?.name || 'You') : 'Arc Coach'}
                </div>
                <div className="message-bubble">
                  {renderMessageContent(msg.text)}
                </div>

                {/* Grounded Knowledge Sources Section */}
                {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                  <div className="sources-container">
                    <button
                      type="button"
                      className="sources-toggle-btn"
                      onClick={() => toggleSources(msg.id)}
                      aria-expanded={!!expandedSources[msg.id]}
                    >
                      <span className="sources-icon">📚</span>
                      <span className="sources-toggle-text">
                        Knowledge Sources ({msg.sources.length})
                      </span>
                      <span className="sources-chevron">
                        {expandedSources[msg.id] ? '▲' : '▼'}
                      </span>
                    </button>

                    {expandedSources[msg.id] && (
                      <div className="sources-dropdown">
                        {msg.sources.map((src, sIdx) => (
                          <div key={sIdx} className="source-item">
                            <div className="source-header">
                              <span className={`source-cat-badge cat-${src.category}`}>
                                {src.category}
                              </span>
                              <span className="source-title">{src.title}</span>
                            </div>
                            {src.source && (
                              <div className="source-reference">{src.source}</div>
                            )}
                            {src.sourceUrl && (
                              <a
                                href={src.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="source-url-link"
                              >
                                View Publication / Reference ↗
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Thinking / Loading State */}
          {isThinking && (
            <div className="chat-message ai-message thinking-message">
              <div className="message-avatar">⚡</div>
              <div className="message-content-wrapper">
                <div className="message-sender-name">Arc Coach</div>
                <div className="message-bubble thinking-bubble">
                  <div className="typing-indicator">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                  <span className="thinking-text">Arc is retrieving knowledge & generating coaching...</span>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="coach-error-banner">
            <span>{errorMessage}</span>
            <button className="dismiss-error-btn" onClick={() => setErrorMessage('')}>✕</button>
          </div>
        )}

        {/* Quick Suggestion Chips */}
        <div className="quick-prompts-bar">
          <span className="quick-prompts-label">Suggested:</span>
          <div className="quick-prompts-list">
            {QUICK_PROMPTS.map((prompt, idx) => (
              <button
                key={idx}
                className="prompt-chip"
                onClick={() => handleSendMessage(prompt)}
                disabled={isThinking || !user}
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        {/* Message Input Form */}
        <div className="chat-input-container">
          <textarea
            ref={inputRef}
            className="chat-textarea"
            placeholder={user ? "Ask Arc anything about your workout, nutrition, or goal..." : "Please create a profile first..."}
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isThinking || !user}
            rows="1"
          />
          <div className="input-controls">
            {messages.length > 1 && (
              <button
                type="button"
                className="clear-chat-btn"
                onClick={handleClearChat}
                title="Reset session conversation"
                disabled={isThinking}
              >
                Reset
              </button>
            )}
            <button
              type="button"
              className="send-button"
              onClick={() => handleSendMessage()}
              disabled={!inputMessage.trim() || isThinking || !user}
            >
              {isThinking ? (
                <span className="btn-spinner"></span>
              ) : (
                <span>Send</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Coach;
