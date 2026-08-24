import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { getUserById, chatWithCoach, getWeeklyReview, substituteExercise, askAboutMyData, getAiStatus } from '../services/api';
import { useToast } from '../context/ToastContext';
import './Coach.css';

const QUICK_PROMPTS = [
  "Generate Weekly Review",
  "How can I break through my bench plateau?",
  "What are my recent PRs?",
  "Should I increase my training weight?",
  "How much protein should I aim for daily?",
  "How can I optimize sleep and recovery?"
];

const Coach = () => {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [inputMessage, setInputMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [isThinking, setIsThinking] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [aiStatus, setAiStatus] = useState({ isReady: true, provider: 'Google Gemini', chunkCount: 38 });
  const [expandedSources, setExpandedSources] = useState({});
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    loadUserProfileAndStatus();
  }, []);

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

  const loadUserProfileAndStatus = async () => {
    try {
      const statusRes = await getAiStatus();
      setAiStatus({
        isReady: statusRes.geminiConfigured !== false,
        provider: statusRes.provider || 'Google Gemini',
        chunkCount: statusRes.knowledgeChunksIndexed || 38
      });
    } catch (e) {
      setAiStatus({ isReady: false, provider: 'Offline', chunkCount: 0 });
    }

    const userId = localStorage.getItem('arc_user_id');

    if (!userId) {
      setLoadingUser(false);
      setMessages([
        {
          id: 'welcome-generic',
          role: 'assistant',
          text: "Hello, I am Arc Coach. Create your profile to unlock personalized coaching grounded in exercise science and tailored to your logged workouts.",
          sources: [],
          timestamp: new Date()
        }
      ]);
      return;
    }

    try {
      const profile = await getUserById(userId);
      setUser(profile);

      const profileSummary = [];
      if (profile.goal) profileSummary.push(`Goal: ${profile.goal}`);
      if (profile.weight) profileSummary.push(`${profile.weight} kg`);
      if (profile.daysPerWeek) profileSummary.push(`${profile.daysPerWeek} days/week`);
      if (profile.diet && profile.diet !== 'No Preference') profileSummary.push(`${profile.diet}`);

      const summaryText = profileSummary.length > 0 ? ` (${profileSummary.join(' • ')})` : '';

      setMessages([
        {
          id: 'welcome-personalized',
          role: 'assistant',
          text: `Hello ${profile.name || profile.username || 'Athlete'}. I have your profile loaded${summaryText}. I am ready to assist with progressive overload, session fatigue management, exercise form cues, and nutrition targets. What would you like to review?`,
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
          text: "Hello! I am Arc Coach. How can I assist you with your training or nutrition today?",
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

    const updatedMessages = [...messages, newUserMessage];
    setMessages(updatedMessages);
    setInputMessage('');
    setIsThinking(true);

    const userId = localStorage.getItem('arc_user_id');

    if (!userId) {
      setIsThinking(false);
      setErrorMessage('Please create a profile before chatting with Arc Coach.');
      return;
    }

    try {
      // Build history payload only from real past conversation turns (excluding welcome greetings and the new message)
      const previousTurns = messages.filter(
        m => !m.id?.startsWith('welcome-') && m.text && m.text.trim().length > 0
      );

      const historyPayload = previousTurns
        .slice(-10)
        .map(m => ({
          role: m.role,
          content: m.text.trim()
        }));

      let replyData;

      if (text.toLowerCase().includes('weekly review')) {
        replyData = await getWeeklyReview(userId);
      } else if (text.toLowerCase().includes('why has my') || text.toLowerCase().includes('recent prs') || text.toLowerCase().includes('my data')) {
        replyData = await askAboutMyData(userId, text);
      } else {
        replyData = await chatWithCoach(userId, text, historyPayload);
      }

      const responseText = replyData?.message || replyData?.review || replyData?.answer || 'I could not generate a response. Please try again.';

      const assistantMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        text: responseText,
        sources: replyData?.sources || [],
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (err) {
      console.error('Coach communication error:', err);
      const isKeyMissing = err.message && (err.message.includes('API key') || err.message.includes('GEMINI_API_KEY'));
      const errText = isKeyMissing
        ? 'AI coaching is currently unavailable. Add your API key to enable it.'
        : (err.message || 'Unable to connect to Arc Coach right now.');
      
      setErrorMessage(errText);
      toast.error(errText);
    } finally {
      setIsThinking(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleClearChat = () => {
    if (messages.length <= 1) return;
    if (window.confirm('Clear coaching conversation history?')) {
      loadUserProfileAndStatus();
      setErrorMessage('');
      toast.info('Conversation cleared.');
    }
  };

  const formatTextWithMarkdown = (content) => {
    if (!content) return '';
    const parts = content.split(/(\*\*.*?\*\*|\n\n|\n)/g);

    return parts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={index}>{part.slice(2, -2)}</strong>;
      }
      if (part === '\n\n') {
        return <br key={index} className="double-br" />;
      }
      if (part === '\n') {
        return <br key={index} />;
      }
      return part;
    });
  };

  return (
    <div className="coach-container container">
      {/* Header Section */}
      <div className="coach-header">
        <div>
          <div className="coach-badge-row">
            <h1>Coach</h1>
            <span className={`ai-status-indicator ${aiStatus.isReady ? 'status-ready' : 'status-offline'}`}>
              <span className="status-dot"></span>
              {aiStatus.isReady ? 'Ready' : 'API Key Required'}
            </span>
          </div>
          <p className="coach-subtitle">
            Context-aware training, recovery, and nutrition intelligence.
          </p>
        </div>

        {user ? (
          <div className="coach-user-profile-badge">
            <div className="user-avatar">{(user.name || user.username || 'A').charAt(0).toUpperCase()}</div>
            <div className="user-profile-info">
              <span className="user-name">{user.name || user.username}</span>
              <span className="user-goal-tag">{user.goal || 'General Fitness'} {user.weight ? `• ${user.weight}kg` : ''}</span>
            </div>
          </div>
        ) : (
          <div className="coach-no-profile-warning">
            <span>No profile active</span>
            <Link to="/profile" className="btn btn-secondary btn-xs">Create Profile</Link>
          </div>
        )}
      </div>

      {/* Chat Interface */}
      <div className="chat-interface">
        <div className="chat-messages-container">
          {messages.map((msg) => (
            <div key={msg.id} className={`chat-message ${msg.role === 'user' ? 'user-message' : 'ai-message'}`}>
              <div className="message-avatar">
                {msg.role === 'user' ? ((user?.name || user?.username || 'U').charAt(0).toUpperCase()) : 'A'}
              </div>
              <div className="message-content-wrapper">
                <div className="message-sender-name">
                  {msg.role === 'user' ? (user?.name || user?.username || 'You') : 'Arc'}
                </div>
                <div className="message-bubble">
                  {formatTextWithMarkdown(msg.text)}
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
                      <span>Citations ({msg.sources.length})</span>
                      <span className="sources-chevron">
                        {expandedSources[msg.id] ? '▲' : '▼'}
                      </span>
                    </button>

                    {expandedSources[msg.id] && (
                      <div className="sources-dropdown">
                        {msg.sources.map((src, sIdx) => (
                          <div key={sIdx} className="source-item">
                            <div className="source-header">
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
                                View Reference ↗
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

          {isThinking && (
            <div className="chat-message ai-message thinking-message">
              <div className="message-avatar">A</div>
              <div className="message-content-wrapper">
                <div className="message-sender-name">Arc</div>
                <div className="message-bubble thinking-bubble">
                  <div className="typing-indicator">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                  <span className="thinking-text">Reviewing your performance logs & exercise science...</span>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {errorMessage && (
          <div className="coach-error-banner">
            <span>{errorMessage}</span>
            <button className="dismiss-error-btn" onClick={() => setErrorMessage('')}>✕</button>
          </div>
        )}

        {/* Quick Suggestion Chips */}
        <div className="quick-prompts-bar">
          <div className="quick-prompts-list">
            {QUICK_PROMPTS.map((promptText, idx) => (
              <button
                key={idx}
                type="button"
                className="prompt-chip"
                disabled={isThinking}
                onClick={() => handleSendMessage(promptText)}
              >
                {promptText}
              </button>
            ))}
          </div>
        </div>

        {/* Input Bar */}
        <div className="chat-input-container">
          <textarea
            ref={inputRef}
            className="chat-textarea"
            rows="1"
            placeholder={user ? "Ask about form cues, progressive overload, recovery, or nutrition..." : "Set up your profile to chat with Arc..."}
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isThinking || !user}
          />
          <div className="input-controls">
            {messages.length > 2 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleClearChat}
                title="Clear conversation"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              disabled={isThinking || !inputMessage.trim() || !user}
              onClick={() => handleSendMessage()}
            >
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Coach;
