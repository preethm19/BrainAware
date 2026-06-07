import { useState, useEffect, useRef } from 'react'
import useEEGStream from './useEEGStream.js'

/**
 * Single 0–100 focus score that always returns a number.
 *
 * Priority order:
 *   1. Live hardware → real `beta_focus` from WebSocket
 *   2. Simulated backend data → `beta_focus` from SimulatedEEGStream
 *      (processed_data/ features replayed through the classifier)
 *   3. Client-side fallback → smooth sine-based oscillation
 *
 * Never returns `null` — games always have a focus value.
 */
const LIVE_LAYER_KEY = 'beta_focus'
const GRACE_MS = 1500

function clampScore(value) {
  return Math.max(0, Math.min(100, Math.round(value)))
}

export default function useFocusScore(active = true) {
  const { isLive, isSimulated, scores } = useEEGStream()
  const [graceExpired, setGraceExpired] = useState(false)
  const [fallbackScore, setFallbackScore] = useState(50)
  const fallbackRef = useRef(null)

  useEffect(() => {
    if (!active) return undefined
    setGraceExpired(false)
    const id = setTimeout(() => setGraceExpired(true), GRACE_MS)
    return () => clearTimeout(id)
  }, [active])

  useEffect(() => {
    if (!active) return undefined

    if (isLive || isSimulated) {
      if (fallbackRef.current) {
        clearInterval(fallbackRef.current)
        fallbackRef.current = null
      }
      return undefined
    }

    if (!graceExpired) return undefined

    let t = Math.random() * 100
    fallbackRef.current = setInterval(() => {
      t += 0.15
      const base = 52.5 + 27.5 * Math.sin(t * 0.3)
      const noise = (Math.random() - 0.5) * 6
      setFallbackScore(clampScore(base + noise))
    }, 600)

    return () => {
      if (fallbackRef.current) {
        clearInterval(fallbackRef.current)
        fallbackRef.current = null
      }
    }
  }, [active, isLive, isSimulated, graceExpired])

  if (!active) return 50

  const layerScore = scores?.[LIVE_LAYER_KEY]
  if (typeof layerScore === 'number') {
    return clampScore(layerScore)
  }

  if (!graceExpired) return 50

  return fallbackScore
}
