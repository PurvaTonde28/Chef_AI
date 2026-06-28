/**
 * API Service
 * Centralized Axios instance with auth interceptors, error handling,
 * and all API call functions.
 */

import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

// Create axios instance
const api = axios.create({
  baseURL: BASE_URL,
  timeout: 60000, // 60s for Gemini calls
  headers: { 'Content-Type': 'application/json' },
})

// Request interceptor - attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('auth_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor - handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired - clear auth and redirect to login
      localStorage.removeItem('auth_token')
      localStorage.removeItem('auth_user')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

// ---- Auth APIs ----

export const authAPI = {
  register: (data) => api.post('/api/auth/register', data),
  login: (data) => api.post('/api/auth/login', data),
  getMe: () => api.get('/api/auth/me'),
  updateProfile: (data) => api.put('/api/auth/profile', data),
}

// ---- Recipe APIs ----

export const recipeAPI = {
  byName: (data) => api.post('/api/recipes/by-name', data),

  byIngredients: (data) => api.post('/api/recipes/by-ingredients', data),

  byYouTube: (data) => api.post('/api/recipes/by-youtube', data),

  bySearch: (data) => api.post('/api/recipes/by-search', data),

  byImage: (file, servings = 4, language = 'en', dietaryFilter = 'none') => {
    const formData = new FormData()
    formData.append('image', file)
    formData.append('servings', servings)
    formData.append('language', language)
    formData.append('dietary_filter', dietaryFilter)
    return api.post('/api/recipes/by-image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  cacheStats: () => api.get('/api/recipes/cache-stats'),
}

// ---- Ingredient APIs ----

export const ingredientAPI = {
  substitute: (ingredient, recipeContext = null, dietaryFilter = 'none') =>
    api.post('/api/ingredients/substitute', {
      ingredient,
      recipe_context: recipeContext,
      dietary_filter: dietaryFilter,
    }),

  smartFridge: (ingredients, language = 'en') =>
    api.post('/api/ingredients/smart-fridge', { ingredients, language }),

  nutrition: (recipeTitle, ingredients) =>
    api.post('/api/ingredients/nutrition', {
      recipe_title: recipeTitle,
      ingredients,
    }),
}

// ---- Voice APIs ----

export const voiceAPI = {
  translate: (text, targetLanguage) =>
    api.post('/api/voice/translate', { text, target_language: targetLanguage }),

  simplify: (stepText, language = 'en') =>
    api.post('/api/voice/simplify', { step_text: stepText, language }),
}

// ---- History APIs ----

export const historyAPI = {
  getHistory: (limit = 20) => api.get(`/api/history/?limit=${limit}`),
  getFavorites: () => api.get('/api/history/favorites'),
  toggleFavorite: (recipeId, recipeData) =>
    api.post('/api/history/favorite', { recipe_id: recipeId, recipe_data: recipeData }),
}

// ---- Utility ----

export const healthCheck = () => api.get('/health')

/**
 * Extract readable error message from Axios error
 */
export function getErrorMessage(error) {
  if (error?.response?.data?.detail) {
    const detail = error.response.data.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) return detail.map(d => d.msg).join(', ')
  }
  if (error?.response?.status === 429) return 'Too many requests. Please wait a moment.'
  if (error?.response?.status === 503) return 'AI service is temporarily unavailable. Please try again.'
  if (error?.message) return error.message
  return 'Something went wrong. Please try again.'
}

export default api
