// Arc Frontend API Service
// Centralizes all API calls so components don't make fetch calls directly.
//
// Architecture: React Component → api.js → Express Endpoint → Controller → MongoDB

const API_BASE = '/api';

/**
 * Base fetch wrapper with error handling.
 * All API calls go through this function.
 */
async function fetchApi(endpoint, options = {}) {
  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });

    const data = await response.json();

    if (!response.ok) {
      // Pass the server's error message if available
      const error = new Error(data.error || `API error: ${response.status}`);
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  } catch (error) {
    // Re-throw API errors as-is, wrap network errors
    if (error.status) {
      throw error;
    }
    console.error('API request failed:', error);
    throw new Error(error.message || 'Unable to connect to the server. Please try again.');
  }
}

// ── Health ──────────────────────────────────────────────

export const checkHealth = () => fetchApi('/health');

// ── Users ───────────────────────────────────────────────

export const getUsers = () => fetchApi('/users');

export const getUserById = (id) => fetchApi(`/users/${id}`);

export const createUser = (data) =>
  fetchApi('/users', { method: 'POST', body: JSON.stringify(data) });

export const updateUser = (id, data) =>
  fetchApi(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const deleteUser = (id) =>
  fetchApi(`/users/${id}`, { method: 'DELETE' });

// ── AI Coach (Day 3) ───────────────────────────────────

export const getAiStatus = () => fetchApi('/ai/status');

export const chatWithCoach = (userId, message, history = []) =>
  fetchApi('/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ userId, message, history }),
  });

// ── Placeholders for future APIs (Days 4+) ──────────────

export const getWorkouts = () => Promise.resolve([]);
export const getNutrition = () => Promise.resolve([]);
