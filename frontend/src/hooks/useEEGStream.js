import { useEffect, useState, useSyncExternalStore } from 'react'
import { WS_URL } from '../lib/apiConfig.js'

/* ──────────────────────────────────────────────────────────────────────────
 * useEEGStream — singleton WebSocket consumer for /ws/eeg
 * ──────────────────────────────────────────────────────────────────────────
 *
 *   Backend wire format (from `backend/app/ws_eeg.py`):
 *     { type: "eeg_chunk", is_live: true,
 *       raw:  [...n], delta: [...n], theta: [...n],
 *       alpha:[...n], beta:  [...n], gamma: [...n],
 *       scores: { beta_focus: 0..100 } }
 *
 *   Or, when no hardware is attached:
 *     { type: "status", is_live: false }
 *
 *   This module:
 *     • Owns ONE WebSocket for the whole app (singleton — duplicating
 *       the connection per component would waste sockets and de-sync
 *       the ring buffers).
 *     • Maintains 500-sample Float32Array ring buffers per band, mirroring
 *       the BrainAware reference (`NeuroSignalPanel.jsx:211`).
 *     • Writes incoming chunks into the buffers using `copyWithin(0, n)`
 *       so old samples shift left and the newest n samples land at the tail.
 *     • Auto-reconnects on close (2 s backoff) and runs a watchdog that
 *       flips `isLive=false` after 3 s of silence — same thresholds as
 *       the reference frontend (`LIVE_TIMEOUT = 3000`).
 *
 *   Components subscribe via `useEEGStream()` to get a reactive snapshot
 *   of `{ isLive, scores, lastChunkAt }`. The ring buffers themselves are
 *   exposed as a stable ref (`getBuffers()`) — never causes re-renders,
 *   read directly inside `requestAnimationFrame` loops.
 * ────────────────────────────────────────────────────────────────────── */

export const BUFFER_SIZE = 500 // 2 s @ 250 Hz — matches backend RAW_BUFFER_SIZE
const LIVE_TIMEOUT_MS = 3000
const RECONNECT_DELAY_MS = 2000
const ALL_BANDS = ['raw', 'delta', 'theta', 'alpha', 'beta', 'gamma']

// ── singleton state ────────────────────────────────────────────────────────

const buffers = Object.fromEntries(
  ALL_BANDS.map((k) => [k, new Float32Array(BUFFER_SIZE)]),
)
let bufferFill = 0 // # of valid samples currently in the buffer (≤ BUFFER_SIZE)
let totalSamplesWritten = 0 // monotonic counter — never resets except on clearBuffers

let snapshot = {
  isLive: false,
  isSimulated: false,
  scores: {}, // e.g. { beta_focus: 73.4 }
  lastChunkAt: 0,
  // Monotonically incremented every chunk so consumers that need to
  // tick on each new sample (canvas oscilloscopes) can detect new data.
  chunkSeq: 0,
}

const subscribers = new Set()

function publish(next) {
  snapshot = { ...snapshot, ...next }
  for (const cb of subscribers) cb()
}

// ── ring-buffer write ──────────────────────────────────────────────────────

function appendChunk(chunk) {
  let rawLen = 0
  for (const key of ALL_BANDS) {
    const incoming = chunk[key]
    if (!incoming || incoming.length === 0) continue
    const buf = buffers[key]
    const n = incoming.length
    if (key === 'raw') rawLen = n
    if (n >= BUFFER_SIZE) {
      // New chunk is bigger than the buffer — keep only the tail.
      buf.set(incoming.slice(incoming.length - BUFFER_SIZE))
    } else {
      buf.copyWithin(0, n)
      for (let i = 0; i < n; i++) buf[BUFFER_SIZE - n + i] = incoming[i]
    }
  }
  bufferFill = Math.min(bufferFill + rawLen, BUFFER_SIZE)
  totalSamplesWritten += rawLen
}

function clearBuffers() {
  for (const key of ALL_BANDS) buffers[key].fill(0)
  bufferFill = 0
  totalSamplesWritten = 0
}

// ── singleton WebSocket lifecycle ──────────────────────────────────────────

let ws = null
let reconnectTimer = null
let watchdogInterval = null
let started = false

function connect() {
  try {
    ws = new WebSocket(WS_URL)
  } catch {
    scheduleReconnect()
    return
  }

  ws.onmessage = (evt) => {
    let msg
    try {
      msg = JSON.parse(evt.data)
    } catch {
      return
    }

    if (msg.type === 'eeg_chunk' && msg.is_live) {
      appendChunk(msg)
      publish({
        isLive: true,
        isSimulated: false,
        scores: msg.scores || snapshot.scores,
        lastChunkAt: performance.now(),
        chunkSeq: snapshot.chunkSeq + 1,
      })
    } else if (msg.type === 'eeg_chunk' && msg.simulated) {
      // Simulated data from backend (processed_data via SimulatedEEGStream).
      // Update scores so games get beta_focus, but don't set isLive.
      publish({
        isLive: false,
        isSimulated: true,
        scores: msg.scores || snapshot.scores,
        lastChunkAt: performance.now(),
        chunkSeq: snapshot.chunkSeq + 1,
      })
    } else if (msg.type === 'status') {
      if (msg.is_live) {
        publish({
          isLive: true,
          isSimulated: false,
          lastChunkAt: performance.now(),
        })
      } else if (msg.simulated) {
        publish({
          isLive: false,
          isSimulated: true,
          lastChunkAt: performance.now(),
        })
      } else if (snapshot.isLive) {
        clearBuffers()
        publish({ isLive: false, isSimulated: false, scores: {} })
      } else {
        publish({ isLive: false, isSimulated: snapshot.isSimulated })
      }
    }
  }

  ws.onclose = () => {
    if (snapshot.isLive) {
      clearBuffers()
      publish({ isLive: false, scores: {} })
    }
    scheduleReconnect()
  }

  ws.onerror = () => {
    // onclose will fire next; let it handle the reconnect.
    try {
      ws && ws.close()
    } catch {
      /* swallow */
    }
  }
}

function scheduleReconnect() {
  if (reconnectTimer) return
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    connect()
  }, RECONNECT_DELAY_MS)
}

function ensureStarted() {
  if (started) return
  started = true

  connect()

  // Liveness watchdog — if no chunk arrives for LIVE_TIMEOUT_MS, flip isLive to false.
  watchdogInterval = setInterval(() => {
    if (
      snapshot.isLive &&
      performance.now() - snapshot.lastChunkAt > LIVE_TIMEOUT_MS
    ) {
      clearBuffers()
      publish({ isLive: false, scores: {} })
    }
  }, 1000)
}

// ── React glue ─────────────────────────────────────────────────────────────

function subscribe(cb) {
  ensureStarted()
  subscribers.add(cb)
  return () => subscribers.delete(cb)
}

function getSnapshot() {
  return snapshot
}

/**
 * Reactive snapshot. Re-renders on every chunk (max ~16 Hz).
 *
 *  Returns: { isLive, scores, lastChunkAt, chunkSeq, getBuffers, getBufferFill }
 *
 *  `getBuffers()` and `getBufferFill()` are stable function refs that read
 *  the current ring buffers without triggering React renders — call them
 *  inside a `useEffect` rAF loop to draw the latest waveform.
 */
export default function useEEGStream() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  return {
    ...snap,
    getBuffers,
    getBufferFill,
  }
}

// One-shot starter for non-hook callers (e.g. canvas renderers).
export function startEEGStream() {
  ensureStarted()
}

export function getBuffers() {
  return buffers
}

export function getBufferFill() {
  return bufferFill
}

export function getTotalSamplesWritten() {
  return totalSamplesWritten
}

// Sync getter for non-React loops (e.g. WaveCanvas rAF) that need to
// know live-vs-fallback per frame without subscribing to re-renders.
export function getIsLive() {
  return snapshot.isLive
}

/**
 * Sync getter for the latest live focus score (0-100) — returns `null`
 * when no live data is available. Useful inside `setInterval` handlers
 * (e.g. Analyser's 1 Hz sampling tick) that want "real if available,
 * else fallback" without calling a React hook.
 */
export function getLiveFocusScore() {
  if (!snapshot.isLive && !snapshot.isSimulated) return null
  const score = snapshot.scores?.beta_focus
  if (typeof score !== 'number') return null
  return Math.max(0, Math.min(100, Math.round(score)))
}

/**
 * Specialised hook for components that only care about a single layer
 * score (e.g. games reading `beta_focus`). Avoids re-rendering on every
 * chunk — only when the score for the requested key changes by ≥ 1.
 */
export function useLayerScore(layerKey, fallback = 50) {
  const [value, setValue] = useState(fallback)

  useEffect(() => {
    ensureStarted()
    let last = -Infinity
    const unsubscribe = subscribe(() => {
      const next = snapshot.scores?.[layerKey]
      if (typeof next === 'number' && Math.abs(next - last) >= 1) {
        last = next
        setValue(Math.round(next))
      }
    })
    return unsubscribe
  }, [layerKey])

  return value
}
