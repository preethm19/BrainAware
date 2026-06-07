import { useEffect, useRef, useState } from 'react'

// ─── keyframes (injected once) ──────────────────────────────────────────────

const STYLE_ID = 'animated-brain-keyframes'
function ensureKeyframes() {
  if (typeof document === 'undefined') return
  if (document.getElementById(STYLE_ID)) return
  const el = document.createElement('style')
  el.id = STYLE_ID
  el.textContent = `
    @keyframes brainPulse {
      0%, 100% { transform: scale(1); }
      50%      { transform: scale(1.08); }
    }
  `
  document.head.appendChild(el)
}

// ─── helpers ────────────────────────────────────────────────────────────────

function colorFor(score) {
  if (score > 65) return '#4a7c59'
  if (score >= 35) return '#c47a5a'
  return '#8b2a2a'
}

function pulseFor(score) {
  if (score > 65) return '1s'
  if (score >= 35) return '2s'
  return '3s'
}

function labelFor(score) {
  if (score > 65) return 'HIGH FOCUS'
  if (score >= 35) return 'MODERATE'
  return 'LOW FOCUS'
}

// ─── component ──────────────────────────────────────────────────────────────

export default function AnimatedBrain({ focusScore = 60 }) {
  ensureKeyframes()

  // Smoothly debounce color/state changes so labels don't flicker on tiny
  // jitters across bucket boundaries. CSS transitions then fade the actual
  // color/filter swap over 1.5s once it commits.
  const [displayedColor, setDisplayedColor] = useState(() => colorFor(focusScore))
  const colorTimer = useRef(null)
  useEffect(() => {
    const next = colorFor(focusScore)
    if (next === displayedColor) return undefined
    clearTimeout(colorTimer.current)
    colorTimer.current = setTimeout(() => setDisplayedColor(next), 800)
    return () => clearTimeout(colorTimer.current)
  }, [focusScore, displayedColor])

  const pulseSpeed = pulseFor(focusScore)
  const label =
    displayedColor === '#4a7c59'
      ? 'HIGH FOCUS'
      : displayedColor === '#c47a5a'
        ? 'MODERATE'
        : 'LOW FOCUS'
  // Defensive fallback if displayedColor ever drifts out of the bucket palette.
  const safeLabel = label || labelFor(focusScore)

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.5rem',
      }}
    >
      <div
        style={{
          animation: `brainPulse ${pulseSpeed} ease-in-out infinite`,
          fontSize: 72,
          lineHeight: 1,
          filter: `drop-shadow(0 0 12px ${displayedColor}) drop-shadow(0 0 24px ${displayedColor})`,
          transition: 'filter 1.5s ease',
        }}
        aria-hidden="true"
      >
        🧠
      </div>
      <div
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.75rem',
          letterSpacing: '0.18em',
          color: displayedColor,
          transition: 'color 1.5s ease',
        }}
      >
        {safeLabel}
      </div>
    </div>
  )
}
