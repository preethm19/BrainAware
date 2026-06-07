import { useEffect, useRef, useState } from 'react'
import WaveCanvas from './WaveCanvas.jsx'
import AnimatedBrain from '../../components/AnimatedBrain.jsx'
import useEEGStream from '../../hooks/useEEGStream.js'
import { API_BASE } from '../../lib/apiConfig.js'
import {
  attentionFill,
  buildReport,
  formatMMSS,
} from './utils.js'

export default function ActiveView({ totalMinutes, onComplete }) {
  const totalSeconds = Math.max(1, Math.floor(totalMinutes * 60))

  const [secondsRemaining, setSecondsRemaining] = useState(totalSeconds)
  const { scores, isLive } = useEEGStream()
  const wsScore =
    typeof scores?.beta_focus === 'number'
      ? Math.round(scores.beta_focus)
      : null
  const [moodScore, setMoodScore] = useState(null)
  const displayScore = wsScore ?? moodScore ?? 0
  // Drives the LIVE dot blink without re-rendering the whole tree.
  const [blink, setBlink] = useState(true)

  // Mutable session state — kept in refs to avoid stale closures.
  const intervalRef = useRef(null)
  const blinkRef = useRef(null)
  const elapsedRef = useRef(0)
  const finalizedRef = useRef(false)
  const focusRef = useRef(displayScore)
  focusRef.current = displayScore
  const sessionRef = useRef({
    samples: [],
    peakScore: 0,
    peakTime: 0,
  })

  // Fallback poll: if the WS isn't delivering scores, ask /api/mood.
  useEffect(() => {
    let cancelled = false

    async function pollMood() {
      if (wsScore != null) return
      try {
        const res = await fetch(`${API_BASE}/api/mood`)
        if (!res.ok) return
        const data = await res.json()
        const next =
          typeof data?.focus_score === 'number'
            ? data.focus_score
            : typeof data?.scores?.beta_focus === 'number'
            ? data.scores.beta_focus
            : null
        if (!cancelled && typeof next === 'number') {
          const clamped = Math.max(0, Math.min(100, Math.round(next)))
          setMoodScore(clamped)
        }
      } catch {
        /* ignore */
      }
    }

    pollMood()
    const id = setInterval(pollMood, 1000)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [wsScore, isLive])

  // Tick once per second using a wall-clock anchor so we don't drift.
  useEffect(() => {
    const startedAt = Date.now()

    intervalRef.current = setInterval(() => {
      const elapsed = Math.min(
        totalSeconds,
        Math.floor((Date.now() - startedAt) / 1000),
      )
      // Skip if we re-tick within the same second (rare but possible).
      if (elapsed === elapsedRef.current && elapsed > 0) return
      elapsedRef.current = elapsed

      const score = focusRef.current
      sessionRef.current.samples.push({ timestamp: elapsed, focusScore: score })
      if (score > sessionRef.current.peakScore) {
        sessionRef.current.peakScore = score
        sessionRef.current.peakTime = elapsed
      }

      setSecondsRemaining(totalSeconds - elapsed)
      if (elapsed >= totalSeconds) {
        clearInterval(intervalRef.current)
        finalize(elapsed)
      }
    }, 1000)

    blinkRef.current = setInterval(() => setBlink((b) => !b), 600)

    return () => {
      clearInterval(intervalRef.current)
      clearInterval(blinkRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function finalize(actualElapsed) {
    if (finalizedRef.current) return
    finalizedRef.current = true
    onComplete(
      buildReport({
        samples: sessionRef.current.samples,
        selectedSeconds: totalSeconds,
        actualElapsedSeconds: actualElapsed,
        peakScore: sessionRef.current.peakScore,
        peakTime: sessionRef.current.peakTime,
        completedAt: new Date(),
      }),
    )
  }

  function handleStopClick() {
    // Native confirm dialog per spec.
    const ok = window.confirm('End session early and see your report?')
    if (!ok) return
    // Stop both intervals immediately so no further ticks fire.
    clearInterval(intervalRef.current)
    clearInterval(blinkRef.current)
    finalize(elapsedRef.current)
  }

  const barColor = attentionFill(displayScore)

  return (
    <>
      {/* Fixed session top bar (overlays the global navbar during active state). */}
      <div className="fixed inset-x-0 top-0 z-40 surface-flat border-b border-rule">
        <div className="mx-auto flex w-[min(1200px,94%)] items-center justify-between gap-4 py-4">
          {/* Left: LIVE indicator */}
          <div
            className="flex items-center gap-2 text-muted"
            style={{
              fontFamily: '"DM Mono", monospace',
              fontSize: '0.8rem',
              letterSpacing: '0.12em',
            }}
          >
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 rounded-full"
              style={{
                backgroundColor: '#c47a5a',
                opacity: blink ? 1 : 0.25,
                boxShadow: blink ? '0 0 8px rgba(196, 122, 90, 0.6)' : 'none',
                transition: 'opacity 200ms ease, box-shadow 200ms ease',
              }}
            />
            LIVE
          </div>

          {/* Center: session title */}
          <div
            className="hidden text-ink sm:block"
            style={{
              fontFamily: '"Space Grotesk", sans-serif',
              fontWeight: 500,
              fontSize: '1rem',
              letterSpacing: '-0.005em',
            }}
          >
            Focus Session
          </div>

          {/* Right: timer + stop */}
          <div className="flex items-center gap-4">
            <div
              className="tabular-nums"
              style={{
                fontFamily: '"Space Grotesk", sans-serif',
                fontWeight: 600,
                fontSize: '2rem',
                lineHeight: 1,
                color: '#1a1a1a',
                letterSpacing: '-0.02em',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formatMMSS(secondsRemaining)}
            </div>
            <button
              type="button"
              onClick={handleStopClick}
              className="rounded-full transition-colors duration-200"
              style={{
                fontFamily: '"DM Mono", monospace',
                fontSize: '0.75rem',
                letterSpacing: '0.04em',
                padding: '0.4rem 0.9rem',
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderColor: '#c47a5a',
                color: '#c47a5a',
                backgroundColor: 'transparent',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(196, 122, 90, 0.1)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent'
              }}
            >
              ■ Stop Session
            </button>
          </div>
        </div>
      </div>

      {/* Animated brain banner — sits between the top bar and the wave
          channels and reflects the live focus score. */}
      <div
        style={{
          width: '100%',
          display: 'flex',
          justifyContent: 'center',
          padding: '12px 0',
          borderBottom: '1px solid #d4c9b8',
          height: 140,
          alignItems: 'center',
          boxSizing: 'border-box',
        }}
      >
        <AnimatedBrain focusScore={displayScore} />
      </div>

      {/* Main content */}
      <section className="mx-auto w-[min(1200px,94%)] animate-fade-in-up">
        <div className="mt-2 flex flex-col gap-5 lg:flex-row">
          {/* Wave board */}
          <div className="card flex-1 overflow-hidden p-0">
            <WaveCanvas
              label="GAMMA"
              labelHz="30–64 Hz"
              stroke="#8b6f9e"
              strokeWidth={1.5}
              height={120}
              bandKey="gamma"
            />
            <WaveCanvas
              label="BETA"
              labelHz="13–30 Hz"
              stroke="#1a1a1a"
              strokeWidth={2}
              height={120}
              bandKey="beta"
            />
            <WaveCanvas
              label="ALPHA"
              labelHz="8–13 Hz"
              stroke="#4a7c59"
              strokeWidth={1.5}
              height={120}
              bandKey="alpha"
            />
            <WaveCanvas
              label="THETA"
              labelHz="4–8 Hz"
              stroke="#7a6f63"
              strokeWidth={1.5}
              height={120}
              bandKey="theta"
            />
            <WaveCanvas
              label="DELTA"
              labelHz="0.5–4 Hz"
              stroke="#a89880"
              strokeWidth={1}
              height={120}
              bandKey="delta"
              isLast
            />
          </div>

          {/* Attention panel */}
          <div
            className="card flex flex-col items-center justify-between p-6"
            style={{ width: 200, flexShrink: 0 }}
          >
            <div
              className="uppercase text-faded"
              style={{
                fontFamily: '"DM Mono", monospace',
                fontSize: '0.65rem',
                letterSpacing: '0.22em',
              }}
            >
              Focus Score
            </div>

            <div
              className="text-ink tabular-nums"
              style={{
                fontFamily: '"Space Grotesk", sans-serif',
                fontWeight: 600,
                fontSize: '3rem',
                lineHeight: 1,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {displayScore}
            </div>

            {/* Vertical bar */}
            <div
              className="relative my-2 overflow-hidden"
              style={{
                width: 18,
                height: 180,
                borderRadius: 999,
                border: '1px solid #d4c9b8',
                backgroundColor: '#f5f0e8',
              }}
            >
              <div
                className="absolute bottom-0 left-0 right-0"
                style={{
                  height: `${displayScore}%`,
                  backgroundColor: barColor,
                  transition:
                    'height 700ms cubic-bezier(0.4, 0, 0.2, 1), background-color 400ms ease',
                }}
              />
            </div>

            <div
              className="text-muted"
              style={{
                fontFamily: '"DM Mono", monospace',
                fontSize: '0.75rem',
                letterSpacing: '0.04em',
              }}
            >
              Attention Level
            </div>
          </div>
        </div>
      </section>

    </>
  )
}
