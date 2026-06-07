// Shared formatting + bucketing helpers for the Game Arena screens.

// Shared game constants (kept here so sub-view modules don't need to
// reach back into their parent orchestrator — avoids circular imports).
export const RACER_SECONDS = 60
export const SNIPER_TOTAL_SHOTS = 10

export function formatMMSS(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const m = Math.floor(safe / 60)
  const s = safe % 60
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

export function formatDurationHuman(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const m = Math.floor(safe / 60)
  const s = safe % 60
  if (m === 0) return `${s} sec`
  if (s === 0) return `${m} min`
  return `${m} min ${s} sec`
}

// Color used by the LIVE focus badges and the dynamic dot grid.
export function focusColorBucket(score) {
  if (score > 65) return 'high' // soft green
  if (score >= 35) return 'mid' // amber
  return 'low' // red
}

export function focusInk(score) {
  const b = focusColorBucket(score)
  if (b === 'high') return '#4a7c59'
  if (b === 'mid') return '#c47a5a'
  return '#8b2a2a'
}

// Same color buckets as analyser, used for the post-game timeline.
export function timelineFill(avg) {
  if (avg == null) return '#d4c9b8'
  if (avg > 60) return '#4a7c59'
  if (avg >= 30) return '#c47a5a'
  return '#d4c9b8'
}

// Bucket per-second focus samples into N-second windows.
export function bucketTimeline(samples, totalSeconds, windowSize = 5) {
  const total = Math.max(windowSize, totalSeconds || 0)
  const numWindows = Math.max(1, Math.ceil(total / windowSize))
  const buckets = []
  for (let i = 0; i < numWindows; i++) {
    const start = i * windowSize
    const end = start + windowSize
    const inWindow = samples.filter(
      (s) => s.timestamp >= start && s.timestamp < end,
    )
    const avg =
      inWindow.length > 0
        ? inWindow.reduce((sum, s) => sum + s.focusScore, 0) / inWindow.length
        : null
    buckets.push({ start, end, avg })
  }
  return buckets
}

export function averageScore(samples) {
  if (!samples || samples.length === 0) return 0
  return Math.round(
    samples.reduce((sum, s) => sum + s.focusScore, 0) / samples.length,
  )
}
