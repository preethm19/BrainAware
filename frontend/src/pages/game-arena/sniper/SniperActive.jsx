import { useEffect, useRef, useState } from 'react'
import { GameTarget } from '../icons.jsx'
import { focusInk, SNIPER_TOTAL_SHOTS } from '../utils.js'

const CANVAS_HEIGHT = 500

// Ring radii for hit detection (px from center).
const RINGS = [
  { radius: 12, score: 10, label: 'Bullseye' },
  { radius: 24, score: 8, label: 'Inner' },
  { radius: 36, score: 6, label: 'Mid' },
  { radius: 48, score: 4, label: 'Outer' },
  { radius: 60, score: 2, label: 'Edge' },
]

function randomTargetPos(stageW, stageH) {
  const margin = 80
  return {
    x: margin + Math.random() * (stageW - margin * 2),
    y: margin + Math.random() * (stageH - margin * 2),
  }
}

export default function SniperActive({ focusScore, onShotsChange, onComplete }) {
  const stageRef = useRef(null)
  const targetRef = useRef(null)
  const focusRef = useRef(focusScore)
  focusRef.current = focusScore

  const [shotsTaken, setShotsTaken] = useState(0)
  const [targetPos, setTargetPos] = useState({ x: 400, y: 250 })
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })
  const [swayOffset, setSwayOffset] = useState({ x: 0, y: 0 })
  const [flashList, setFlashList] = useState([])

  const sessionRef = useRef({
    samples: [],
    shots: [],
    bullseyes: 0,
    onTarget: 0,
    totalScore: 0,
    bestShot: { shotNum: 0, score: 0 },
  })
  const finalizedRef = useRef(false)
  const stageWidthRef = useRef(0)
  const stageHeightRef = useRef(0)

  // 1Hz tick: sample logging + sway update.
  useEffect(() => {
    const startedAt = Date.now()
    const id = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000)
      const score = focusRef.current
      sessionRef.current.samples.push({ timestamp: elapsed, focusScore: score })

      // Sway increases as focus drops.
      const swayMagnitude = ((100 - score) / 100) * 18
      setSwayOffset({
        x: (Math.random() - 0.5) * swayMagnitude,
        y: (Math.random() - 0.5) * swayMagnitude,
      })
    }, 1000)
    return () => clearInterval(id)
  }, [])

  // Track mouse position.
  useEffect(() => {
    function handleMove(e) {
      const stage = stageRef.current
      if (!stage) return
      const rect = stage.getBoundingClientRect()
      setMousePos({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      })
    }
    window.addEventListener('pointermove', handleMove)
    return () => window.removeEventListener('pointermove', handleMove)
  }, [])

  // Initialize target position once stage is mounted.
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const rect = stage.getBoundingClientRect()
    stageWidthRef.current = rect.width
    stageHeightRef.current = rect.height
    setTargetPos(randomTargetPos(rect.width, rect.height))
  }, [])

  function handleShoot() {
    if (shotsTaken >= SNIPER_TOTAL_SHOTS || finalizedRef.current) return

    const stage = stageRef.current
    if (!stage) return

    const newShotCount = shotsTaken + 1
    setShotsTaken(newShotCount)
    if (onShotsChange) onShotsChange(newShotCount)

    // Crosshair center = mouse + sway offset.
    const crosshairX = mousePos.x + swayOffset.x
    const crosshairY = mousePos.y + swayOffset.y

    // Distance from crosshair to target center.
    const dx = crosshairX - targetPos.x
    const dy = crosshairY - targetPos.y
    const dist = Math.sqrt(dx * dx + dy * dy)

    let shotScore = 0
    let ringLabel = 'Miss'
    for (const ring of RINGS) {
      if (dist <= ring.radius) {
        shotScore = ring.score
        ringLabel = ring.label
        break
      }
    }

    if (shotScore > 0) {
      sessionRef.current.onTarget += 1
      if (shotScore === 10) sessionRef.current.bullseyes += 1
    }
    sessionRef.current.totalScore += shotScore
    sessionRef.current.shots.push({
      shotNum: newShotCount,
      score: shotScore,
      distance: Math.round(dist),
      focusAtShot: focusRef.current,
    })
    if (shotScore > sessionRef.current.bestShot.score) {
      sessionRef.current.bestShot = { shotNum: newShotCount, score: shotScore }
    }

    // Flash callout.
    const flashId = Date.now()
    const flashText = shotScore > 0 ? `+${shotScore}` : 'MISS'
    const flashColor = shotScore >= 8 ? '#4a7c59' : shotScore >= 4 ? '#c47a5a' : '#8b2a2a'
    setFlashList((prev) => [
      ...prev,
      { id: flashId, x: crosshairX, y: crosshairY, text: flashText, color: flashColor },
    ])
    setTimeout(() => {
      setFlashList((prev) => prev.filter((f) => f.id !== flashId))
    }, 700)

    // Move target to new position after a brief pause.
    if (newShotCount < SNIPER_TOTAL_SHOTS) {
      setTimeout(() => {
        const rect = stage.getBoundingClientRect()
        setTargetPos(randomTargetPos(rect.width, rect.height))
      }, 300)
    } else {
      // All shots taken → finalize.
      setTimeout(() => {
        finalize()
      }, 800)
    }
  }

  function finalize() {
    if (finalizedRef.current) return
    finalizedRef.current = true
    onComplete({
      samples: sessionRef.current.samples,
      shots: sessionRef.current.shots,
      totalScore: sessionRef.current.totalScore,
      onTarget: sessionRef.current.onTarget,
      bullseyes: sessionRef.current.bullseyes,
      bestShot: sessionRef.current.bestShot,
      completedAt: new Date(),
    })
  }

  // Crosshair size inversely proportional to focus.
  const crosshairRadius = 8 + ((100 - focusScore) / 100) * 52
  const crosshairColor = focusInk(focusScore)
  const crosshairX = mousePos.x + swayOffset.x
  const crosshairY = mousePos.y + swayOffset.y

  return (
    <section className="mx-auto w-[min(1200px,94%)]">
      <div
        ref={stageRef}
        onClick={handleShoot}
        className="relative w-full cursor-crosshair overflow-hidden rounded-2xl border border-rule"
        style={{
          height: CANVAS_HEIGHT,
          backgroundColor: 'rgba(255, 252, 245, 0.35)',
          backdropFilter: 'blur(2px)',
        }}
      >
        {/* Target */}
        <div
          ref={targetRef}
          className="pointer-events-none absolute"
          style={{
            left: targetPos.x,
            top: targetPos.y,
            transform: 'translate(-50%, -50%)',
            transition: 'left 400ms ease-out, top 400ms ease-out',
          }}
        >
          <GameTarget size={120} />
        </div>

        {/* Crosshair (follows mouse + sway) */}
        <svg
          className="pointer-events-none absolute inset-0"
          style={{ width: '100%', height: '100%' }}
        >
          <g
            style={{
              transform: `translate(${crosshairX}px, ${crosshairY}px)`,
              transition: 'transform 80ms linear',
            }}
          >
            {/* Circle */}
            <circle
              cx="0"
              cy="0"
              r={crosshairRadius}
              fill="none"
              stroke={crosshairColor}
              strokeWidth="2"
              style={{ transition: 'r 600ms ease, stroke 600ms ease' }}
            />
            {/* Crosshair lines */}
            <line
              x1="0"
              y1={-crosshairRadius - 10}
              x2="0"
              y2={-crosshairRadius - 2}
              stroke={crosshairColor}
              strokeWidth="2"
              strokeLinecap="round"
              style={{ transition: 'stroke 600ms ease' }}
            />
            <line
              x1="0"
              y1={crosshairRadius + 2}
              x2="0"
              y2={crosshairRadius + 10}
              stroke={crosshairColor}
              strokeWidth="2"
              strokeLinecap="round"
              style={{ transition: 'stroke 600ms ease' }}
            />
            <line
              x1={-crosshairRadius - 10}
              y1="0"
              x2={-crosshairRadius - 2}
              y2="0"
              stroke={crosshairColor}
              strokeWidth="2"
              strokeLinecap="round"
              style={{ transition: 'stroke 600ms ease' }}
            />
            <line
              x1={crosshairRadius + 2}
              y1="0"
              x2={crosshairRadius + 10}
              y2="0"
              stroke={crosshairColor}
              strokeWidth="2"
              strokeLinecap="round"
              style={{ transition: 'stroke 600ms ease' }}
            />
            {/* Center dot */}
            <circle cx="0" cy="0" r="2" fill={crosshairColor} style={{ transition: 'fill 600ms ease' }} />
          </g>
        </svg>

        {/* Shot flash callouts */}
        {flashList.map((flash) => (
          <div
            key={flash.id}
            className="ga-shot-flash pointer-events-none absolute"
            style={{
              left: flash.x,
              top: flash.y,
              transform: 'translate(-50%, 0)',
              fontFamily: '"Space Grotesk", sans-serif',
              fontWeight: 600,
              fontSize: '1.4rem',
              color: flash.color,
              textShadow: '0 0 8px rgba(255, 252, 245, 0.9)',
            }}
          >
            {flash.text}
          </div>
        ))}
      </div>

      {/* Footer hint */}
      <div
        className="mt-3 text-center text-faded"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.7rem',
          letterSpacing: '0.06em',
        }}
      >
        high focus · tight crosshair · low focus · wide sway
      </div>
    </section>
  )
}
