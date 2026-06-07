import { createContext, useContext, useEffect } from 'react'
import useHardwareStatus from '../hooks/useHardwareStatus.js'
import { API_BASE } from '../lib/apiConfig.js'

const HardwareContext = createContext()

/**
 * HardwareProvider — single source of truth for EEG data mode.
 *
 *   `hardwareConnected` — backend reports live Arduino stream (`is_live`).
 *   `usingSimulation`   — auto-true when backend is up but no hardware;
 *                         games/analyser consume simulated processed_data.
 *   `chatConfigured`    — GROQ_API_KEY present on the backend.
 */
export function HardwareProvider({ children }) {
  const status = useHardwareStatus()

  const hardwareConnected = status.isLive
  const usingSimulation = !status.isLive && status.backendOnline

  // Ensure the backend EEG simulator thread is running whenever we connect.
  useEffect(() => {
    if (!status.backendOnline) return undefined
    const ctrl = new AbortController()
    fetch(`${API_BASE}/api/session/start`, {
      method: 'POST',
      signal: ctrl.signal,
    }).catch(() => {})
    return () => ctrl.abort()
  }, [status.backendOnline])

  return (
    <HardwareContext.Provider
      value={{
        hardwareConnected,
        usingSimulation,
        backendOnline: status.backendOnline,
        hardwarePort: status.hardwarePort,
        layerKeys: status.layerKeys,
        chatConfigured: status.chatConfigured,
        dataSource: status.dataSource,
      }}
    >
      {children}
    </HardwareContext.Provider>
  )
}

export function useHardware() {
  return useContext(HardwareContext)
}
