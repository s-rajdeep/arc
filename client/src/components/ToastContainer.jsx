import React from 'react';
import { useToastState } from '../context/ToastContext';
import './Toast.css';

export default function ToastContainer() {
  const { toasts, removeToast } = useToastState();

  if (!toasts || toasts.length === 0) return null;

  const getIcon = (type) => {
    switch (type) {
      case 'success':
        return '✓';
      case 'error':
        return '✕';
      case 'warning':
        return '⚠️';
      case 'info':
      default:
        return 'ℹ';
    }
  };

  return (
    <div className="toast-portal-container" aria-live="polite" aria-atomic="true">
      {toasts.map((t) => (
        <div key={t.id} className={`toast-card toast-${t.type}`} role="alert">
          <span className="toast-icon">{getIcon(t.type)}</span>
          <p className="toast-message">{t.message}</p>
          <button
            type="button"
            className="toast-close-btn"
            onClick={() => removeToast(t.id)}
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
