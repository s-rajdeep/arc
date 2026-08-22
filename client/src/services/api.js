// Arc Frontend API Service
// Centralizes all API calls so components don't make fetch calls directly.
//
// Architecture: React Component → api.js → Express Endpoint → Controller → MongoDB

const API_BASE = import.meta.env.VITE_API_URL 
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/api` 
  : '/api';

/**
 * Token Helpers
 */
export const getAuthToken = () => localStorage.getItem('arc_auth_token');
export const setAuthToken = (token) => {
  if (token) {
    localStorage.setItem('arc_auth_token', token);
  } else {
    localStorage.removeItem('arc_auth_token');
  }
};

/**
 * Base fetch wrapper with error handling & auth header.
 */
async function fetchApi(endpoint, options = {}) {
  try {
    const token = getAuthToken();
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
      headers,
      ...options,
    });

    const data = await response.json();

    if (!response.ok) {
      const error = new Error(data.message || data.error || `API error: ${response.status}`);
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  } catch (error) {
    if (error.status) {
      throw error;
    }
    console.error('API request failed:', error);
    throw new Error(error.message || 'Unable to connect to the server. Please try again.');
  }
}

// ── Health ──────────────────────────────────────────────

export const checkHealth = () => fetchApi('/health');

// ── Authentication ──────────────────────────────────────

export const registerUser = (userData) =>
  fetchApi('/auth/register', { method: 'POST', body: JSON.stringify(userData) });

export const loginUser = (credentials) =>
  fetchApi('/auth/login', { method: 'POST', body: JSON.stringify(credentials) });

export const getAuthMe = () => fetchApi('/auth/me');

export const updateHealthConstraints = (healthConstraints, userId = null) =>
  fetchApi('/auth/health-constraints', {
    method: 'PUT',
    body: JSON.stringify({ healthConstraints, userId })
  });

export const logoutUser = () => {
  setAuthToken(null);
  return fetchApi('/auth/logout', { method: 'POST' }).catch(() => {});
};

// ── Users ───────────────────────────────────────────────

export const getUsers = () => fetchApi('/users');

export const getUserById = (id) => fetchApi(`/users/${id}`);

export const createUser = (data) =>
  fetchApi('/users', { method: 'POST', body: JSON.stringify(data) });

export const updateUser = (id, data) =>
  fetchApi(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const deleteUser = (id) =>
  fetchApi(`/users/${id}`, { method: 'DELETE' });

// ── Standard Exercise Database ───────────────────────────

export const getExercises = (params = {}) => {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.category) query.set('category', params.category);
  if (params.equipment) query.set('equipment', params.equipment);
  if (params.movementPattern) query.set('movementPattern', params.movementPattern);
  if (params.difficulty) query.set('difficulty', params.difficulty);
  const qStr = query.toString();
  return fetchApi(`/exercises${qStr ? `?${qStr}` : ''}`);
};

export const getExerciseById = (id) => fetchApi(`/exercises/${id}`);

export const getExerciseHistory = (id, userId) =>
  fetchApi(`/exercises/${id}/history${userId ? `?userId=${encodeURIComponent(userId)}` : ''}`);

// ── Saved Routines & Training Splits ────────────────────

export const getRoutines = (userId = null) =>
  fetchApi(`/routines${userId ? `?userId=${encodeURIComponent(userId)}` : ''}`);

export const getRoutineById = (id) => fetchApi(`/routines/${id}`);

export const createRoutine = (data) =>
  fetchApi('/routines', { method: 'POST', body: JSON.stringify(data) });

export const updateRoutine = (id, data) =>
  fetchApi(`/routines/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const deleteRoutine = (id) =>
  fetchApi(`/routines/${id}`, { method: 'DELETE' });

export const duplicateRoutine = (id, userId = null) =>
  fetchApi(`/routines/${id}/duplicate`, {
    method: 'POST',
    body: JSON.stringify({ userId })
  });

export const activateRoutine = (id, userId = null) =>
  fetchApi(`/routines/${id}/activate`, {
    method: 'POST',
    body: JSON.stringify({ userId })
  });

// ── AI Coach & RAG ──────────────────────────────────────

export const getAiStatus = () => fetchApi('/ai/status');

export const chatWithCoach = (userId, message, history = []) =>
  fetchApi('/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ userId, message, history }),
  });

export const substituteExercise = (currentExerciseName, availableEquipment = [], userId = null) =>
  fetchApi('/ai/substitute', {
    method: 'POST',
    body: JSON.stringify({ currentExerciseName, availableEquipment, userId })
  });

export const getWeeklyReview = (userId) =>
  fetchApi('/ai/weekly-review', {
    method: 'POST',
    body: JSON.stringify({ userId })
  });

export const askAboutMyData = (userId, question) =>
  fetchApi('/ai/ask-data', {
    method: 'POST',
    body: JSON.stringify({ userId, question })
  });

// ── Workouts & Programs ─────────────────────────────────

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

// ── Workout Sessions & Logging ───────────────────────────

export const logWorkoutSession = (sessionData) =>
  fetchApi('/workout-sessions', {
    method: 'POST',
    body: JSON.stringify(sessionData),
  });

export const getWorkoutSessions = (userId, limit = 20) =>
  fetchApi(`/workout-sessions?userId=${encodeURIComponent(userId)}&limit=${limit}`);

// ── Progress & PRs ──────────────────────────────────────

export const getProgressSummary = (userId) =>
  fetchApi(`/progress/${encodeURIComponent(userId)}`);

export const getUserPRs = (userId) =>
  fetchApi(`/progress/prs/${encodeURIComponent(userId)}`);

export const logWeightEntry = (userId, weight, date = null, notes = '') =>
  fetchApi('/progress/weight', {
    method: 'POST',
    body: JSON.stringify({ userId, weight, date, notes }),
  });

export const getWeightHistory = (userId) =>
  fetchApi(`/progress/weight/${encodeURIComponent(userId)}`);

// ── Nutrition Guidelines & College Mess Assistant ────────

export const getNutrition = (userId = null) =>
  fetchApi(`/nutrition${userId ? `?userId=${encodeURIComponent(userId)}` : ''}`);

export const getMessMealRecommendation = (availableFoods, userId = null) =>
  fetchApi('/nutrition/mess-assistant', {
    method: 'POST',
    body: JSON.stringify({ availableFoods, userId })
  });



