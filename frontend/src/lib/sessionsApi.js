import { API_BASE, getUserId } from './apiConfig.js'

/* ──────────────────────────────────────────────────────────────────────────
 * sessionsApi — thin client for /api/sessions/*
 * ──────────────────────────────────────────────────────────────────────────
 *
 *   Every function is best-effort: if the backend is unreachable, the
 *   call simply resolves with `null` (or a sentinel). Callers should
 *   treat persistence as a side benefit, not a precondition for UI.
 *
 *   Wire formats match `backend/app/main.py`:
 *     POST /api/sessions/study  { user_id, payload }   → { record }
 *     POST /api/sessions/game   { user_id, payload }   → { record }
 *     GET  /api/sessions?user_id=...                   → { studies, games }
 * ────────────────────────────────────────────────────────────────────── */

const SAVE_TIMEOUT_MS = 4000
const FETCH_TIMEOUT_MS = 4000

function withTimeout(ms) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  return { signal: ctrl.signal, clear: () => clearTimeout(timer) }
}

async function postJson(path, body, timeoutMs) {
  const t = withTimeout(timeoutMs)
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: t.signal,
    })
    t.clear()
    if (!res.ok) return null
    return await res.json()
  } catch {
    t.clear()
    return null
  }
}

async function getJson(path, timeoutMs) {
  const t = withTimeout(timeoutMs)
  try {
    const res = await fetch(`${API_BASE}${path}`, { signal: t.signal })
    t.clear()
    if (!res.ok) return null
    return await res.json()
  } catch {
    t.clear()
    return null
  }
}

// ── public API ─────────────────────────────────────────────────────────────

export async function saveStudySession(payload) {
  return postJson(
    '/api/sessions/study',
    { user_id: getUserId(), payload },
    SAVE_TIMEOUT_MS,
  )
}

export async function saveGameRun(kind, payload) {
  // `kind` is one of "racer" | "sniper" | (future) "summit".
  // We tag it onto the payload so reports can group by game type.
  return postJson(
    '/api/sessions/game',
    { user_id: getUserId(), payload: { game: kind, ...payload } },
    SAVE_TIMEOUT_MS,
  )
}

export async function fetchAllSessions() {
  const userId = getUserId()
  const data = await getJson(
    `/api/sessions?user_id=${encodeURIComponent(userId)}`,
    FETCH_TIMEOUT_MS,
  )
  if (!data) return null
  return {
    studies: Array.isArray(data.studies) ? data.studies : [],
    games: Array.isArray(data.games) ? data.games : [],
  }
}
