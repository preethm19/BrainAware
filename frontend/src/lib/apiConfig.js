// Single source of truth for the backend HTTP + WebSocket endpoints.
// Override at build time with `VITE_ANCHORA_API` if you ever deploy the
// backend somewhere other than localhost:7860.

const ENV_BASE =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_ANCHORA_API
    : undefined

export const API_BASE = ENV_BASE || 'http://127.0.0.1:7860'

// Derive the WebSocket URL from API_BASE so a single env var configures both.
export const WS_URL = API_BASE.replace(/^http/, 'ws') + '/ws/eeg'

// Anonymous user id, persisted in localStorage so all writes (sessions,
// games, chat) belong to the same logical user across reloads.
const USER_ID_KEY = 'anchora.user_id'

export function getUserId() {
  if (typeof window === 'undefined') return 'anon'
  let id = window.localStorage.getItem(USER_ID_KEY)
  if (!id) {
    id =
      'u_' +
      (typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
        : Math.random().toString(36).slice(2, 14))
    window.localStorage.setItem(USER_ID_KEY, id)
  }
  return id
}
