// Arc Frontend API Service
// Centralizes all API calls so components don't make fetch calls directly.
//
// Architecture: React Component → api.js → Express Endpoint → Controller → MongoDB

const API_BASE = import.meta.env.VITE_API_URL 
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/api` 
  : '/api';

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
      const error = new Error(data.message || data.error || `API error: ${response.status}`);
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

// ── AI Coach (Day 3 & Day 4) ────────────────────────────

export const getAiStatus = () => fetchApi('/ai/status');

export const chatWithCoach = (userId, message, history = []) =>
  fetchApi('/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ userId, message, history }),
  });

// ── Workouts & Programs (Day 5 & Day 6) ─────────────────

export const generateWorkoutProgram = (userId) =>
  fetchApi('/workouts/generate', {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });

export const getCurrentWorkout = (userId) =>
  fetchApi(`/workouts/current?userId=${encodeURIComponent(userId)}`);

export const getWorkoutById = (id) =>
  fetchApi(`/workouts/${id}`);

export const createWorkoutProgram = (data) =>
  fetchApi('/workouts', {
    method: 'POST',
    body: JSON.stringify(data),
  });

// ── Workout Sessions & Logging (Day 5) ───────────────────

export const logWorkoutSession = (sessionData) =>
  fetchApi('/workout-sessions', {
    method: 'POST',
    body: JSON.stringify(sessionData),
  });

export const getWorkoutSessions = (userId, limit = 20) =>
  fetchApi(`/workout-sessions?userId=${encodeURIComponent(userId)}&limit=${limit}`);

export const getExerciseHistory = (userId, exercise) =>
  fetchApi(`/workout-sessions/exercise-history?userId=${encodeURIComponent(userId)}&exercise=${encodeURIComponent(exercise)}`);

// ── Progress & Weight Tracking (Day 5) ───────────────────

export const getProgressSummary = (userId) =>
  fetchApi(`/progress/${encodeURIComponent(userId)}`);

export const logWeightEntry = (userId, weight, date = null, notes = '') =>
  fetchApi('/progress/weight', {
    method: 'POST',
    body: JSON.stringify({ userId, weight, date, notes }),
  });

export const getWeightHistory = (userId) =>
  fetchApi(`/progress/weight/${encodeURIComponent(userId)}`);

// ── Nutrition Guidelines & Macro Calculation ─────────────

export const getNutrition = (userId = null) =>
  fetchApi(`/nutrition${userId ? `?userId=${encodeURIComponent(userId)}` : ''}`);


