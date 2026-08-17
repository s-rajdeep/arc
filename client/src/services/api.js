const API_BASE = '/api';

async function fetchApi(endpoint, options = {}) {
  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('API request failed:', error);
    throw error;
  }
}

export const checkHealth = () => fetchApi('/health');

export const getUsers = () => fetchApi('/users');
export const getUserById = (id) => fetchApi(`/users/${id}`);
export const createUser = (data) => fetchApi('/users', { method: 'POST', body: JSON.stringify(data) });
export const updateUser = (id, data) => fetchApi(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteUser = (id) => fetchApi(`/users/${id}`, { method: 'DELETE' });

// Placeholders for future APIs
export const getWorkouts = () => Promise.resolve([]);
export const getNutrition = () => Promise.resolve([]);
export const chatWithCoach = (message) => Promise.resolve({ response: 'Coming soon!' });
