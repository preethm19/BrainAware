import { useEffect, useState } from 'react'
import { API_BASE } from '../lib/apiConfig.js'

/* ──────────────────────────────────────────────────────────────────────────
 * useHardwareStatus — polls GET /api/status every 5 s
 * ──────────────────────────────────────────────────────────────────────────
 *
 *   Returns a stable shape regardless of backend availability:
 *
 *     {
 *       isLive: boolean,            // hardware connected & streaming
 *       isSimulated: boolean,       // backend serving processed_data simulation
 *       isRunning: boolean,         // backend stream thread alive
 *       hardwarePort: string|null,
 *       layerKeys: string[],        // e.g. ["beta_focus"]
 *       dataSource: string|null,    // "hardware" | "processed_data"
 *       chatConfigured: boolean,    // GROQ_API_KEY present on the backend
 *       backendOnline: boolean,     // /api/status responded at least once recently
 *     }
 *
 *   When the backend is unreachable everything degrades to a sensible
 *   "no hardware, no chat" state — the frontend never crashes on a
 *   missing server.
 * ────────────────────────────────────────────────────────────────────── */

const POLL_INTERVAL_MS = 5000
const FETCH_TIMEOUT_MS = 2500

const INITIAL_STATE = {
  isLive: false,
  isSimulated: false,
  isRunning: false,
  hardwarePort: null,
  layerKeys: [],
  dataSource: null,
  chatConfigured: false,
  backendOnline: false,
}

export default function useHardwareStatus() {
  const [status, setStatus] = useState(INITIAL_STATE)

  useEffect(() => {
    let cancelled = false

    async function poll() {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS)
      try {
        const res = await fetch(`${API_BASE}/api/status`, { signal: ctrl.signal })
        clearTimeout(timer)
        if (!res.ok) throw new Error(`status ${res.status}`)
        const json = await res.json()
        if (cancelled) return
        setStatus({
          isLive: !!json.is_live,
          isSimulated: !!json.is_simulated,
          isRunning: !!json.is_running,
          hardwarePort: json.hardware_port || null,
          layerKeys: Array.isArray(json.layer_keys) ? json.layer_keys : [],
          dataSource: json.data_source || null,
          chatConfigured: !!json.chat_configured,
          backendOnline: true,
        })
      } catch {
        clearTimeout(timer)
        if (cancelled) return
        setStatus((prev) => ({ ...INITIAL_STATE, layerKeys: prev.layerKeys }))
      }
    }

    poll()
    const id = setInterval(poll, POLL_INTERVAL_MS)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  return status
}
