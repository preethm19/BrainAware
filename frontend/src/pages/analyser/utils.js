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
  return `${m} min ${s.toString().padStart(2, '0')} sec`
}

// Color buckets for the LIVE attention bar.
export function attentionFill(score) {
  if (score > 60) return '#4a7c59' // sage
  if (score >= 30) return '#a89880' // faded
  return '#c47a5a' // terracotta
}

// Color buckets for the REPORT focus timeline.
export function timelineFill(avg) {
  if (avg > 60) return '#4a7c59' // green
  if (avg >= 30) return '#c47a5a' // amber
  return '#d4c9b8' // light grey
}

// Build a finalized report object from the running session state.
// `actualElapsedSeconds` is the real elapsed time (which may be < the
// originally selected duration if the user stopped early).
export function buildReport({
  samples,
  selectedSeconds,
  actualElapsedSeconds,
  peakScore,
  peakTime,
  completedAt,
}) {
  const focusedSeconds = samples.filter((s) => s.focusScore > 60).length
  const averageScore =
    samples.length > 0
      ? Math.round(
          samples.reduce((sum, s) => sum + s.focusScore, 0) / samples.length,
        )
      : 0

  // Distracted runs = number of separate stretches where focus dipped < 40.
  let distractedRuns = 0
  let inRun = false
  for (const s of samples) {
    if (s.focusScore < 40) {
      if (!inRun) {
        distractedRuns += 1
        inRun = true
      }
    } else {
      inRun = false
    }
  }

  return {
    samples,
    selectedSeconds,
    actualElapsedSeconds,
    focusedSeconds,
    averageScore,
    peakScore,
    peakTime,
    distractedRuns,
    completedAt,
  }
}

// Bucket the samples into 30-second windows and return per-window averages.
// Returns at least one bucket so the timeline always has something to render.
export function bucketTimeline(samples, totalSeconds, windowSize = 30) {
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
