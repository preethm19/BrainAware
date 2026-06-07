/**
 * Full-viewport background that swaps the body's static dot grid for
 * one whose dot color reflects the current focus score.
 *
 *   focus > 65   →  soft green   #4a7c59 @ 0.4
 *   35..65       →  amber        #c47a5a @ 0.3
 *   focus < 35   →  red          #8b2a2a @ 0.35
 *
 * Implemented as three radial-gradient layers cross-faded via
 * `opacity` so we get a clean 1.5s ease transition between buckets
 * (CSS can't transition `background-image` directly).
 *
 * Sits at z-0 with `pointer-events: none` so it never blocks the
 * game canvas above it.
 */
export default function DynamicDotGrid({ focusScore = 60 }) {
  const isHigh = focusScore > 65
  const isLow = focusScore < 35
  const isMid = !isHigh && !isLow

  const baseLayer = {
    position: 'absolute',
    inset: 0,
    backgroundSize: '32px 32px',
    transition: 'opacity 1.5s ease',
  }

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
        backgroundColor: '#f5f0e8',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          ...baseLayer,
          backgroundImage:
            'radial-gradient(circle, #4a7c59 3px, transparent 3px)',
          opacity: isHigh ? 0.4 : 0,
        }}
      />
      <div
        style={{
          ...baseLayer,
          backgroundImage:
            'radial-gradient(circle, #c47a5a 3px, transparent 3px)',
          opacity: isMid ? 0.3 : 0,
        }}
      />
      <div
        style={{
          ...baseLayer,
          backgroundImage:
            'radial-gradient(circle, #8b2a2a 3px, transparent 3px)',
          opacity: isLow ? 0.35 : 0,
        }}
      />
    </div>
  )
}
