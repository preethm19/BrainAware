import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useFocusScore from '../hooks/useFocusScore.js'
import { useHardware } from '../context/HardwareContext.jsx'
import FocusDebugSlider from '../components/FocusDebugSlider.jsx'
import { saveGameRun } from '../lib/sessionsApi.js'

const SUMMIT_SECONDS = 45

// ─── helpers ────────────────────────────────────────────────────────────────

function dotBackgroundStyle(score) {
  let color = '#4a7c59'
  let alpha = 0.4
  if (score < 35) {
    color = '#8b2a2a'
    alpha = 0.35
  } else if (score < 65) {
    color = '#c47a5a'
    alpha = 0.35
  }
  const r = parseInt(color.slice(1, 3), 16)
  const g = parseInt(color.slice(3, 5), 16)
  const b = parseInt(color.slice(5, 7), 16)
  return {
    backgroundColor: '#f5f0e8',
    backgroundImage: `radial-gradient(circle, rgba(${r}, ${g}, ${b}, ${alpha}) 1.5px, transparent 2px)`,
    backgroundSize: '32px 32px',
    transition: 'all 1.5s ease',
  }
}

function focusColor(score) {
  if (score > 65) return '#4a7c59'
  if (score >= 35) return '#c47a5a'
  return '#8b2a2a'
}

function formatMMSS(s) {
  const m = Math.floor(s / 60)
  const ss = s % 60
  return `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
}

// ─── keyframes (injected once) ──────────────────────────────────────────────

const STYLE_ID = 'summit-climb-keyframes'
function ensureKeyframes() {
  if (typeof document === 'undefined') return
  if (document.getElementById(STYLE_ID)) return
  const el = document.createElement('style')
  el.id = STYLE_ID
  el.textContent = `
    @keyframes summitBlizzard {
      from { transform: translate(0, 0); }
      to   { transform: translate(-180px, 220px); }
    }
    @keyframes summitWind {
      from { transform: translateX(120%); }
      to   { transform: translateX(-120%); }
    }
    @keyframes summitClimberBob {
      0%, 100% { transform: translate(-50%, -100%); }
      50%      { transform: translate(-50%, calc(-100% - 1.5px)); }
    }
    @keyframes summitOverlayFade {
      from { opacity: 0; transform: scale(0.96); }
      to   { opacity: 1; transform: scale(1); }
    }
  `
  document.head.appendChild(el)
}

// ─── climber svg ────────────────────────────────────────────────────────────

function Climber() {
  return (
    <svg width="14" height="20" viewBox="0 0 14 20" fill="none" aria-hidden="true">
      <circle cx="7" cy="3" r="2.4" fill="#1a1a1a" />
      <line x1="7" y1="6" x2="7" y2="13" stroke="#1a1a1a" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="7" y1="8" x2="2" y2="11" stroke="#1a1a1a" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="7" y1="8" x2="12" y2="10" stroke="#1a1a1a" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="7" y1="13" x2="3" y2="19" stroke="#1a1a1a" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="7" y1="13" x2="11" y2="19" stroke="#1a1a1a" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

// ─── main wrapper ───────────────────────────────────────────────────────────

export default function SummitClimb() {
  const navigate = useNavigate()
  const [phase, setPhase] = useState('idle')
  const [report, setReport] = useState(null)
  const [manualFocus, setManualFocus] = useState(null)
  const { usingSimulation, hardwareConnected } = useHardware()
  const showDebugSlider = usingSimulation || !hardwareConnected

  ensureKeyframes()

  if (phase === 'idle') {
    return (
      <SummitIdle onStart={() => { setManualFocus(null); setPhase('active') }} onBack={() => navigate('/game-arena')} />
    )
  }
  if (phase === 'active') {
    return (
      <SummitActiveGate
        onEnd={(r) => {
          setReport(r)
          setPhase('report')
          saveGameRun('summit', {
            ...r,
            completedAt: new Date().toISOString(),
          }).catch(() => {})
        }}
        onBack={() => navigate('/game-arena')}
        manualFocus={manualFocus}
        setManualFocus={setManualFocus}
        showDebugSlider={showDebugSlider}
      />
    )
  }
  return (
    <SummitReport
      report={report}
      onPlayAgain={() => {
        setReport(null)
        setPhase('active')
      }}
      onBack={() => navigate('/game-arena')}
    />
  )
}

// ─── IDLE ───────────────────────────────────────────────────────────────────

function SummitIdle({ onStart, onBack }) {
  return (
    <section className="mx-auto flex w-[min(720px,94%)] flex-col fade-up">
      <div className="mb-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-muted transition-colors hover:text-ink"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.8rem',
            letterSpacing: '0.04em',
          }}
        >
          <span aria-hidden="true">&larr;</span> Back to Games
        </button>
      </div>

      <div className="card p-10 text-center">
        <span
          className="inline-flex items-center gap-2 border border-rule px-3 py-1 uppercase text-muted"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.7rem',
            letterSpacing: '0.22em',
          }}
        >
          <span className="inline-block h-1 w-1 rounded-full" style={{ backgroundColor: '#4a7c59' }} />
          endurance
        </span>
        <h1
          className="mt-5 text-ink"
          style={{
            fontFamily: '"Space Grotesk", sans-serif',
            fontWeight: 600,
            fontSize: 'clamp(2.2rem, 4.5vw, 3rem)',
            letterSpacing: '-0.02em',
          }}
        >
          Summit Climb
        </h1>
        <p
          className="mx-auto mt-4 max-w-md text-muted"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.9rem',
            lineHeight: 1.7,
            letterSpacing: '0.02em',
          }}
        >
          Your focus is your grip. Maintain high beta power to push toward the
          summit. Lose concentration and the blizzard pushes you back. 45
          seconds. Reach the top.
        </p>

        <button
          type="button"
          onClick={onStart}
          className="press-effect mt-8 px-8 py-3 transition-colors duration-200"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.8rem',
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            backgroundColor: '#1a1a1a',
            color: '#ffffff',
            border: '1px solid #1a1a1a',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#2c2c2c')}
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#1a1a1a')}
        >
          Begin Ascent
        </button>
      </div>
    </section>
  )
}

// ─── ACTIVE ─────────────────────────────────────────────────────────────────

// Path geometry as percentages (canvas coordinates):
// peak at (50, 25), base at (50, 95). Climber Y = 95 - 0.70 * progress.
const PATH_TOP_PCT = 25
const PATH_BOTTOM_PCT = 95

function climberY(progress) {
  return PATH_BOTTOM_PCT + (PATH_TOP_PCT - PATH_BOTTOM_PCT) * (progress / 100)
}

// Pre-computed deterministic particle params (so layout is stable across renders).
const BLIZZARD = Array.from({ length: 20 }, (_, i) => ({
  left: (i * 53) % 100,
  top: (i * 37) % 100,
  delay: -((i * 0.27) % 4),
}))

const WIND_LINES = Array.from({ length: 8 }, (_, i) => ({
  top: 12 + i * 9,
  width: 60 + ((i * 17) % 30),
  delay: -((i * 0.31) % 3),
}))

function SummitActiveGate(props) {
  const rawFocusScore = useFocusScore(true)
  return <SummitActive {...props} rawFocusScore={rawFocusScore ?? 50} />
}

function SummitActive({ onEnd, onBack, manualFocus, setManualFocus, showDebugSlider, rawFocusScore }) {
  const focusScore = (showDebugSlider && manualFocus !== null) ? manualFocus : rawFocusScore
  const focusRef = useRef(focusScore)
  focusRef.current = focusScore

  const [secondsRemaining, setSecondsRemaining] = useState(SUMMIT_SECONDS)
  const [progress, setProgress] = useState(0)
  const [showWinOverlay, setShowWinOverlay] = useState(false)

  const sessionRef = useRef({
    samples: [],         // { t, focusScore, progress }
    peak: 0,
    timeClimbing: 0,     // seconds with progress increasing
    startedAt: Date.now(),
  })
  const endedRef = useRef(false)
  const progressRef = useRef(0)
  progressRef.current = progress

  // 1Hz: countdown, sample logging, and climber movement.
  useEffect(() => {
    const id = setInterval(() => {
      const score = focusRef.current
      const elapsed = Math.floor((Date.now() - sessionRef.current.startedAt) / 1000)

      // Movement rule.
      let delta = 0
      if (score > 65) delta = 3
      else if (score >= 35) delta = 0
      else delta = -4

      const next = Math.max(0, Math.min(100, progressRef.current + delta))
      if (delta > 0) sessionRef.current.timeClimbing += 1
      if (next > sessionRef.current.peak) sessionRef.current.peak = next
      sessionRef.current.samples.push({ t: elapsed, focusScore: score, progress: next })
      setProgress(next)

      // Win condition first.
      if (next >= 100 && !endedRef.current) {
        endedRef.current = true
        setShowWinOverlay(true)
        setTimeout(() => finalize('won'), 1500)
        return
      }

      setSecondsRemaining((s) => {
        if (s <= 1) {
          if (!endedRef.current) {
            endedRef.current = true
            // Fire on next tick so state settles.
            setTimeout(() => finalize('time_up'), 0)
          }
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function finalize(result) {
    const samples = sessionRef.current.samples
    const avgFocus =
      samples.length > 0
        ? samples.reduce((a, b) => a + b.focusScore, 0) / samples.length
        : 0
    const elapsed = Math.floor((Date.now() - sessionRef.current.startedAt) / 1000)
    onEnd({
      result,
      peakAltitude: Math.round(sessionRef.current.peak),
      averageFocus: Math.round(avgFocus),
      timeClimbing: sessionRef.current.timeClimbing,
      timeSurvived: elapsed,
      finalProgress: Math.round(progressRef.current),
      samples,
      totalSeconds: SUMMIT_SECONDS,
    })
  }

  const fc = focusColor(focusScore)
  const cy = climberY(progress)

  // Animation duration scales with focus per spec.
  const blizzardDuration = `${1 + (focusScore / 100) * 3}s`
  const blizzardOpacity = ((100 - focusScore) / 100) * 0.8
  const windDuration = `${1 + (focusScore / 100) * 3}s`

  return (
    <div style={{
      width: '100vw',
      height: '100vh',
      backgroundColor: '#f5f0e8',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      position: 'fixed',
      top: 0,
      left: 0,
    }}>

      {/* TOP BAR */}
      <div style={{
        height: '56px',
        minHeight: '56px',
        flexShrink: 0,
        backgroundColor: 'rgba(245,240,232,0.95)',
        borderBottom: '1px solid #d4c9b8',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 24px',
        zIndex: 50,
        position: 'relative',
      }}>
        <button
          type="button"
          onClick={onBack}
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.85rem',
            color: '#7a6f63',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          ← Games
        </button>
        <span style={{
          fontFamily: '"Space Grotesk", sans-serif',
          fontWeight: 500,
          color: '#1a1a1a',
        }}>
          Summit Climb
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <span style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.85rem',
            color: focusScore > 65 ? '#4a7c59' : focusScore >= 35 ? '#c47a5a' : '#8b2a2a',
          }}>
            Focus: {Math.round(focusScore)}
          </span>
          <span style={{
            fontFamily: '"Space Grotesk", sans-serif',
            fontWeight: 600,
            fontSize: '1.4rem',
            color: '#1a1a1a',
          }}>
            {String(Math.floor(secondsRemaining / 60)).padStart(2, '0')}:
            {String(secondsRemaining % 60).padStart(2, '0')}
          </span>
        </div>
      </div>

      {/* GAME AREA — takes all remaining height */}
      <div style={{
        flex: 1,
        position: 'relative',
        overflow: 'hidden',
        width: '100%',
      }}>

        {/* Dynamic dot grid */}
        <div style={{
          position: 'absolute',
          inset: 0,
          zIndex: 0,
          backgroundImage: `radial-gradient(circle, ${
            focusScore > 65 ? '#4a7c59' :
            focusScore >= 35 ? '#c47a5a' : '#8b2a2a'
          } 3px, transparent 3px)`,
          backgroundSize: '32px 32px',
          opacity: focusScore > 65 ? 0.4 : 0.35,
          transition: 'all 1.5s ease',
        }} />

        {/* Mountain SVG — viewBox 600 tall + xMidYMax slice fills from bottom */}
        <svg
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            width: '100%',
            height: '100%',
            zIndex: 1,
          }}
          viewBox="0 0 1440 600"
          preserveAspectRatio="xMidYMax slice"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Far background mountains */}
          <polygon
            points="0,600 200,320 400,380 600,260 800,360 1000,270 1200,340 1440,290 1440,600"
            fill="#c8d4c0" opacity="0.4"
          />
          {/* Mid mountains */}
          <polygon
            points="0,600 150,400 350,440 550,330 720,400 900,310 1100,380 1300,330 1440,380 1440,600"
            fill="#b8c8b0" opacity="0.5"
          />
          {/* Main mountain */}
          <polygon points="0,600 720,80 1440,600" fill="#a8bca0" />
          {/* Right face darker */}
          <polygon points="720,80 1440,600 820,600" fill="#98ac90" />
          {/* Rocky detail */}
          <polygon
            points="580,280 720,80 860,280 800,260 720,120 640,260"
            fill="#889880" opacity="0.6"
          />
          {/* Snow cap */}
          <polygon
            points="680,190 720,80 760,190 745,175 720,110 695,175"
            fill="#f0ece4" opacity="0.9"
          />
          {/* Snow highlights */}
          <polygon
            points="635,240 680,200 695,225 650,255"
            fill="#f0ece4" opacity="0.5"
          />
          {/* Cliff lines */}
          <line x1="720" y1="80" x2="400" y2="500" stroke="#889880" strokeWidth="1" opacity="0.3" />
          <line x1="720" y1="80" x2="550" y2="520" stroke="#889880" strokeWidth="1" opacity="0.2" />
          <line x1="720" y1="80" x2="900" y2="480" stroke="#889880" strokeWidth="1" opacity="0.3" />
          {/* Dotted path */}
          <line x1="720" y1="570" x2="720" y2="100" stroke="#a89880" strokeWidth="1.5" strokeDasharray="4 6" opacity="0.6" />
        </svg>

        {/* CLIMBER */}
        <div style={{
          position: 'absolute',
          left: '50%',
          bottom: `${5 + progress * 0.75}%`,
          transform: 'translateX(-50%)',
          zIndex: 2,
          fontSize: '20px',
          transition: 'bottom 0.8s ease',
          userSelect: 'none',
        }}>
          🧗
        </div>

        {/* BLIZZARD PARTICLES */}
        {BLIZZARD.map((p, i) => (
          <div key={i} style={{
            position: 'absolute',
            left: p.left + '%',
            top: (p.top * 0.6).toFixed(2) + '%',
            width: '3px',
            height: '3px',
            borderRadius: '50%',
            backgroundColor: 'rgba(255,255,255,0.7)',
            zIndex: 3,
            animation: `blizzard ${blizzardDuration} linear infinite`,
            animationDelay: p.delay + 's',
            opacity: blizzardOpacity,
            transition: 'opacity 1.5s ease',
          }} />
        ))}

        {/* ALTITUDE SIDEBAR */}
        <div style={{
          position: 'absolute',
          left: '32px',
          top: '50%',
          transform: 'translateY(-50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '8px',
          zIndex: 4,
        }}>
          <span style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.7rem',
            color: '#a89880',
          }}>
            SUMMIT
          </span>
          <div style={{
            width: '8px',
            height: '200px',
            backgroundColor: '#d4c9b8',
            borderRadius: '4px',
            position: 'relative',
            overflow: 'hidden',
          }}>
            <div style={{
              position: 'absolute',
              bottom: 0,
              width: '100%',
              height: progress + '%',
              backgroundColor: '#4a7c59',
              borderRadius: '4px',
              transition: 'height 0.8s ease',
            }} />
          </div>
          <span style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.75rem',
            color: '#1a1a1a',
            fontWeight: 500,
          }}>
            {Math.round(progress)}%
          </span>
          <span style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.7rem',
            color: '#a89880',
          }}>
            BASE
          </span>
        </div>

        {/* Win overlay */}
        {showWinOverlay && (
          <div style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(74, 124, 89, 0.9)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 60,
            animation: 'summitOverlayFade 0.4s ease',
          }}>
            <div style={{
              fontFamily: '"Space Grotesk", sans-serif',
              fontWeight: 600,
              color: '#ffffff',
              fontSize: 'clamp(2rem, 5vw, 3.5rem)',
              letterSpacing: '-0.01em',
              textAlign: 'center',
            }}>
              SUMMIT REACHED! 🏔️
            </div>
          </div>
        )}
      </div>

      <FocusDebugSlider
        focusScore={focusScore}
        onFocusChange={setManualFocus}
        isVisible={showDebugSlider}
      />
    </div>
  )
}

// ─── REPORT ─────────────────────────────────────────────────────────────────

function SummitReport({ report, onPlayAgain, onBack }) {
  if (!report) return null
  const {
    result,
    peakAltitude,
    averageFocus,
    timeClimbing,
    timeSurvived,
    finalProgress,
    samples,
    totalSeconds,
  } = report
  const won = result === 'won'

  // 12-segment focus timeline (matches RacerGame report).
  const segments = useMemo(() => {
    const segs = []
    const segLen = totalSeconds / 12
    for (let i = 0; i < 12; i++) {
      const start = i * segLen
      const end = start + segLen
      const inSeg = samples.filter((s) => s.t >= start && s.t < end)
      if (inSeg.length === 0) {
        segs.push({ avg: null, color: '#e8e0d0' })
      } else {
        const avg = inSeg.reduce((a, b) => a + b.focusScore, 0) / inSeg.length
        segs.push({ avg, color: focusColor(avg) })
      }
    }
    return segs
  }, [samples, totalSeconds])

  return (
    <section className="mx-auto w-[min(820px,94%)] fade-up">
      <div className="text-center">
        <span
          className="inline-flex items-center gap-2 border border-rule px-3 py-1 uppercase text-muted"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.7rem',
            letterSpacing: '0.22em',
          }}
        >
          <span
            className="inline-block h-1 w-1 rounded-full"
            style={{ backgroundColor: won ? '#4a7c59' : '#c47a5a' }}
          />
          summit report
        </span>
        <h1
          className="mt-4 text-ink"
          style={{
            fontFamily: '"Space Grotesk", sans-serif',
            fontWeight: 600,
            fontSize: 'clamp(2rem, 4vw, 2.6rem)',
            letterSpacing: '-0.02em',
          }}
        >
          Summit Report
        </h1>
        <p
          className="mt-3"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.95rem',
            color: won ? '#4a7c59' : '#7a6f63',
            letterSpacing: '0.02em',
          }}
        >
          {won
            ? '⛰️ Summit Reached!'
            : `You reached ${finalProgress}% of the summit`}
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="stagger-item" style={{ '--i': 0 }}>
          <ReportMetric label="Peak Altitude" value={`${peakAltitude}%`} sub="highest point reached" />
        </div>
        <div className="stagger-item" style={{ '--i': 1 }}>
          <ReportMetric label="Average Focus" value={String(averageFocus)} sub="0–100 scale" accent={focusColor(averageFocus)} />
        </div>
        <div className="stagger-item" style={{ '--i': 2 }}>
          <ReportMetric
            label={won ? 'Time at Summit' : 'Time Survived'}
            value={`${won ? timeSurvived : timeSurvived}s`}
            sub={`${timeClimbing}s climbing`}
          />
        </div>
        <div className="stagger-item" style={{ '--i': 3 }}>
          <ReportMetric
            label="Result"
            value={won ? 'Summit Reached! 🏔️' : 'Keep Training 💪'}
            sub={won ? 'focus held the climb' : 'try again, keep steady'}
            accent={won ? '#4a7c59' : '#c47a5a'}
          />
        </div>
      </div>

      {/* Focus timeline */}
      <div className="card mt-6 p-6">
        <div
          className="uppercase text-muted"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.7rem',
            letterSpacing: '0.18em',
          }}
        >
          Focus Timeline
        </div>
        <div
          className="mt-4 flex w-full overflow-hidden"
          style={{
            height: 14,
            borderRadius: 999,
            border: '1px solid #d4c9b8',
            backgroundColor: '#f5f0e8',
          }}
        >
          {segments.map((s, i) => {
            const label = s.avg == null ? '—' : String(Math.round(s.avg))
            const labelColor =
              s.avg == null
                ? '#7a6f63'
                : s.avg < 40
                ? '#fffcf5'
                : '#1a1a1a'
            return (
              <div
                key={i}
                title={s.avg == null ? 'no data' : `avg ${Math.round(s.avg)}`}
                style={{
                  flex: 1,
                  backgroundColor: s.color,
                  borderRight:
                    i === segments.length - 1
                      ? 'none'
                      : '1px solid rgba(255, 252, 245, 0.6)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: '"DM Mono", monospace',
                  fontSize: '0.55rem',
                  lineHeight: 1,
                  color: labelColor,
                }}
              >
                {label}
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onBack}
          className="press-effect border bg-cream px-5 py-2.5 transition-colors duration-200"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.75rem',
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            borderColor: '#d4c9b8',
            color: '#1a1a1a',
          }}
        >
          <span aria-hidden="true">&larr;</span> Back to Games
        </button>
        <button
          type="button"
          onClick={onPlayAgain}
          className="press-effect px-6 py-2.5 transition-colors duration-200"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.75rem',
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            backgroundColor: '#1a1a1a',
            color: '#ffffff',
            border: '1px solid #1a1a1a',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#2c2c2c')}
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#1a1a1a')}
        >
          Try Again
        </button>
      </div>
    </section>
  )
}

function ReportMetric({ label, value, sub, accent }) {
  return (
    <div className="card p-6">
      <div className="flex items-center gap-2">
        {accent && (
          <span
            aria-hidden="true"
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: accent }}
          />
        )}
        <div
          className="uppercase text-muted"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.7rem',
            letterSpacing: '0.18em',
          }}
        >
          {label}
        </div>
      </div>
      <div
        className="mt-3 text-ink tabular-nums"
        style={{
          fontFamily: '"Space Grotesk", sans-serif',
          fontWeight: 600,
          fontSize: '1.9rem',
          lineHeight: 1.1,
          letterSpacing: '-0.01em',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}
      </div>
      <div
        className="mt-1 text-muted"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.75rem',
          letterSpacing: '0.02em',
        }}
      >
        {sub}
      </div>
    </div>
  )
}
