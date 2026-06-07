import { useEffect, useRef, useState } from 'react'
import { GameCatcher, GameRunner } from '../icons.jsx'
import { focusInk, RACER_SECONDS } from '../utils.js'

const CANVAS_HEIGHT = 400
const RUNNER_X_RATIO = 0.4
const MAX_DISTANCE_RATIO = 0.45
const CATCH_THRESHOLD = 60

export default function RacerActive({ focusScore, onTick, onComplete }) {
  const stageRef = useRef(null)
  const catcherRef = useRef(null)
  const focusRef = useRef(focusScore)
  focusRef.current = focusScore

  const [secondsRemaining, setSecondsRemaining] = useState(RACER_SECONDS)
  const [caught, setCaught] = useState(false)

  const sessionRef = useRef({
    samples: [],
    minDistance: Infinity,
    minDistanceTime: 0,
  })
  const finalizedRef = useRef(false)
  const stageWidthRef = useRef(0)
  const catcherXRef = useRef(-200)
  const elapsedRef = useRef(0)

  // 1Hz tick: countdown + sample logging.
  useEffect(() => {
    const startedAt = Date.now()
    const id = setInterval(() => {
      const elapsed = Math.min(
        RACER_SECONDS,
        Math.floor((Date.now() - startedAt) / 1000),
      )
      elapsedRef.current = elapsed
      const remaining = RACER_SECONDS - elapsed
      setSecondsRemaining(remaining)
      if (onTick) onTick(remaining)

      const stageW = stageWidthRef.current || 800
      const runnerX = stageW * RUNNER_X_RATIO
      const visibleDistance = Math.max(0, runnerX - catcherXRef.current)
      const score = focusRef.current
      sessionRef.current.samples.push({
        timestamp: elapsed,
        focusScore: score,
        distance: visibleDistance,
      })
      if (visibleDistance < sessionRef.current.minDistance) {
        sessionRef.current.minDistance = visibleDistance
        sessionRef.current.minDistanceTime = elapsed
      }

      if (elapsed >= RACER_SECONDS) {
        clearInterval(id)
        finalize({ survived: true, elapsed })
      }
    }, 1000)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // rAF: lerp catcher toward focus-derived target + collision check.
  useEffect(() => {
    let rafId = 0
    function tick() {
      const stage = stageRef.current
      const catcher = catcherRef.current
      if (!stage || !catcher) {
        rafId = requestAnimationFrame(tick)
        return
      }
      const stageW = stage.clientWidth
      stageWidthRef.current = stageW
      const runnerX = stageW * RUNNER_X_RATIO
      const maxDistance = stageW * MAX_DISTANCE_RATIO
      const targetDistance = (focusRef.current / 100) * maxDistance
      const targetX = runnerX - targetDistance
      catcherXRef.current += (targetX - catcherXRef.current) * 0.04
      catcher.style.transform = `translate3d(${catcherXRef.current}px, 0, 0)`

      if (
        !finalizedRef.current &&
        runnerX - catcherXRef.current <= CATCH_THRESHOLD
      ) {
        setCaught(true)
        return
      }
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [])

  // Caught → 1.5s pause → finalize.
  useEffect(() => {
    if (!caught) return
    const id = setTimeout(() => {
      finalize({ survived: false, elapsed: elapsedRef.current })
    }, 1500)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caught])

  function finalize({ survived, elapsed }) {
    if (finalizedRef.current) return
    finalizedRef.current = true
    onComplete({
      samples: sessionRef.current.samples,
      survived,
      elapsedSeconds: elapsed,
      minDistance: Math.round(
        sessionRef.current.minDistance === Infinity
          ? 0
          : sessionRef.current.minDistance,
      ),
      minDistanceTime: sessionRef.current.minDistanceTime,
      completedAt: new Date(),
    })
  }

  const focusColor = focusInk(focusScore)
  const progressFraction = 1 - secondsRemaining / RACER_SECONDS
  const SEGMENTS = 20
  const filledSegments = Math.round(progressFraction * SEGMENTS)

  return (
    <section className="mx-auto w-[min(1200px,94%)]">
      {/* Segmented timeline progress bar */}
      <div
        style={{
          display: 'flex',
          gap: 3,
          marginBottom: 8,
          height: 3,
        }}
      >
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              borderRadius: 2,
              backgroundColor: i < filledSegments ? '#1a1a1a' : 'rgba(168,152,128,0.25)',
              transition: 'background-color 0.4s ease',
            }}
          />
        ))}
      </div>

      <div
        ref={stageRef}
        className="relative w-full overflow-hidden rounded-2xl border border-rule"
        style={{
          height: CANVAS_HEIGHT,
          backgroundColor: '#faf7f2',
        }}
      >
        {/* Blueprint dot grid background */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: 'radial-gradient(circle, rgba(168,152,128,0.22) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
            pointerEvents: 'none',
          }}
        />

        {/* Distant parallax mountains — slow geometric shapes */}
        <svg
          className="game-parallax-mountains absolute inset-x-0"
          style={{ bottom: 24, width: '200%', height: 140, left: 0, pointerEvents: 'none' }}
          viewBox="0 0 2400 140"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M0 140 L120 60 L200 100 L300 30 L420 110 L540 50 L640 90 L740 20
                   L860 100 L960 55 L1060 90 L1160 10 L1280 80 L1400 45 L1500 100
                   L1600 30 L1720 90 L1820 55 L1920 85 L2020 15 L2140 80 L2240 50
                   L2400 90 L2400 140 Z"
            fill="rgba(168,152,128,0.08)" stroke="rgba(168,152,128,0.14)" strokeWidth="1" />
          <path d="M0 140 L80 80 L160 110 L260 55 L360 95 L460 40 L560 80 L660 110
                   L760 60 L860 100 L960 70 L1060 110 L1160 45 L1260 90 L1360 60
                   L1460 100 L1560 50 L1660 80 L1760 35 L1880 90 L1980 65 L2080 100
                   L2200 45 L2300 85 L2400 60 L2400 140 Z"
            fill="rgba(168,152,128,0.05)" stroke="rgba(168,152,128,0.09)" strokeWidth="0.8" />
        </svg>

        {/* Far parallax dash row */}
        <div
          className="game-parallax-far absolute inset-x-0"
          style={{ top: '42%', height: 5 }}
        />
        {/* Near parallax dash row */}
        <div
          className="game-parallax-ground absolute inset-x-0"
          style={{ bottom: 26, height: 7 }}
        />

        {/* Ground line with blueprint grid tick marks */}
        <div
          className="absolute inset-x-0"
          style={{ bottom: 24, height: 2, backgroundColor: '#1a1a1a' }}
        />
        {/* Tick marks every ~8% width */}
        {Array.from({ length: 12 }, (_, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              bottom: 24,
              left: `${(i + 1) * 8}%`,
              width: 1,
              height: i % 3 === 0 ? 8 : 4,
              backgroundColor: 'rgba(26,26,26,0.3)',
            }}
          />
        ))}

        {/* Distance label on ground line */}
        <div
          style={{
            position: 'absolute',
            bottom: 32,
            right: 16,
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.65rem',
            letterSpacing: '0.1em',
            color: 'rgba(26,26,26,0.35)',
          }}
        >
          {secondsRemaining}s
        </div>

        {/* Catcher */}
        <div
          ref={catcherRef}
          className="absolute"
          style={{
            bottom: 24,
            left: 0,
            transform: 'translate3d(-200px, 0, 0)',
            willChange: 'transform',
          }}
        >
          <GameCatcher size={80} />
        </div>

        {/* Runner (fixed at 40% from left) */}
        <div
          className="absolute"
          style={{
            bottom: 24,
            left: `${RUNNER_X_RATIO * 100}%`,
            transform: 'translateX(-50%)',
          }}
        >
          {/* Focus label integrated just above runner — blueprint style */}
          <div
            style={{
              marginBottom: 6,
              textAlign: 'center',
              fontFamily: '"DM Mono", monospace',
              fontSize: '0.65rem',
              letterSpacing: '0.08em',
              color: focusColor,
              transition: 'color 600ms ease',
              borderBottom: `1px solid ${focusColor}`,
              paddingBottom: 2,
            }}
          >
            {focusScore}
          </div>
          <GameRunner size={72} />
        </div>

        {/* Game-over overlay */}
        {caught && (
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ backgroundColor: 'rgba(250,247,242,0.82)', backdropFilter: 'blur(3px)' }}
          >
            <div style={{ textAlign: 'center' }}>
              <div
                style={{
                  fontFamily: '"DM Mono", monospace',
                  fontSize: '0.65rem',
                  letterSpacing: '0.28em',
                  color: '#a89880',
                  textTransform: 'uppercase',
                  marginBottom: 8,
                }}
              >
                terminated
              </div>
              <div
                style={{
                  fontFamily: '"Space Grotesk", sans-serif',
                  fontWeight: 700,
                  fontSize: '2rem',
                  letterSpacing: '-0.03em',
                  color: '#8b2a2a',
                  lineHeight: 1,
                }}
              >
                Caught
              </div>
              <div
                style={{
                  marginTop: 6,
                  fontFamily: '"DM Mono", monospace',
                  fontSize: '0.7rem',
                  color: '#7a6f63',
                }}
              >
                session over
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer hints */}
      <div
        className="mt-3 flex items-center justify-between"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.65rem',
          letterSpacing: '0.08em',
          color: 'rgba(168,152,128,0.6)',
        }}
      >
        <span>↑ focus · catcher recedes</span>
        <span>↓ focus · catcher closes in</span>
      </div>

      <span className="hidden" aria-hidden="true">{secondsRemaining}</span>
    </section>
  )
}
