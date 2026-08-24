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
 * Safely parses responses to avoid `<` unexpected token HTML parse errors.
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

    const contentType = response.headers.get('content-type');
    let data;

    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      const text = await response.text();
      let parsed = null;
      try {
        parsed = JSON.parse(text);
      } catch (e) {
        // Non-JSON response
        const error = new Error(
          response.status === 404 
            ? 'Requested API endpoint not found.' 
            : response.status >= 500 
            ? 'Backend server encountered an error.' 
            : `Server response error (${response.status})`
        );
        error.status = response.status;
        throw error;
      }
      data = parsed;
    }

    if (!response.ok) {
      const errorMsg = data?.message || data?.error || `API error: ${response.status}`;
      const error = new Error(errorMsg);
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
    throw new Error(error.message || 'Unable to connect to the Arc server. Please make sure the backend is running.');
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
  if (params.category && params.category !== 'All') query.set('category', params.category);
  if (params.equipment) query.set('equipment', params.equipment);
  if (params.movementPattern) query.set('movementPattern', params.movementPattern);
  if (params.difficulty) query.set('difficulty', params.difficulty);
  const qStr = query.toString();
  return fetchApi(`/exercises${qStr ? `?${qStr}` : ''}`);
};

export const getExerciseById = (id) => fetchApi(`/exercises/${id}`);

export const getExerciseHistory = (id, userId = null) =>
  fetchApi(`/exercises/${encodeURIComponent(id)}/history${userId ? `?userId=${encodeURIComponent(userId)}` : ''}`);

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

export const generateWorkoutProgram = (userId, options = {}) =>
  fetchApi('/workouts/generate', {
    method: 'POST',
    body: JSON.stringify({ userId, ...options }),
  });

export const getWorkoutCandidates = (userId, seed = null) =>
  fetchApi('/workouts/candidates', {
    method: 'POST',
    body: JSON.stringify({ userId, seed: seed || Date.now() }),
  });

export const selectWorkoutCandidate = (userId, program) =>
  fetchApi('/workouts/select', {
    method: 'POST',
    body: JSON.stringify({ userId, program }),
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

// ── Nutrition Guidelines & Meal Tracking ─────────────────

export const getNutrition = (userId = null) =>
  fetchApi(`/nutrition${userId ? `?userId=${encodeURIComponent(userId)}` : ''}`);

export const getMessMealRecommendation = (availableFoodsOrParams, userId = null) => {
  let body;
  if (availableFoodsOrParams && typeof availableFoodsOrParams === 'object' && !Array.isArray(availableFoodsOrParams)) {
    body = availableFoodsOrParams;
  } else {
    body = { availableFoods: availableFoodsOrParams, userId };
  }
  return fetchApi('/nutrition/mess-assistant', {
    method: 'POST',
    body: JSON.stringify(body)
  });
};

export const logMeal = (mealData) =>
  fetchApi('/nutrition/meals', {
    method: 'POST',
    body: JSON.stringify(mealData)
  });

export const getMeals = (userId = null, date = null) => {
  const query = new URLSearchParams();
  if (userId) query.set('userId', userId);
  if (date) query.set('date', date);
  const qStr = query.toString();
  return fetchApi(`/nutrition/meals${qStr ? `?${qStr}` : ''}`);
};

export const deleteMeal = (mealId, userId = null) =>
  fetchApi(`/nutrition/meals/${mealId}`, {
    method: 'DELETE',
    body: JSON.stringify({ userId })
  });

export const getFoods = (params = {}) => {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.category && params.category !== 'All') query.set('category', params.category);
  const qStr = query.toString();
  return fetchApi(`/nutrition/foods${qStr ? `?${qStr}` : ''}`);
};

