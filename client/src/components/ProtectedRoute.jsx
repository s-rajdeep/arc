import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getAuthToken } from '../services/api';

/**
 * ProtectedRoute — Gates access to authenticated athletes only.
 * Redirects unauthenticated visits to the Landing page (or Auth page).
 */
export default function ProtectedRoute({ children }) {
  const location = useLocation();
  const token = getAuthToken();
  const userId = localStorage.getItem('arc_user_id');

  if (!token || !userId) {
    return <Navigate to="/" state={{ from: location }} replace />;
  }

  return children;
}
