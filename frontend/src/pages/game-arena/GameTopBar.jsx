import { useNavigate } from 'react-router-dom'
import { focusInk } from './utils.js'

/**
 * Shared top bar for the Racer / Sniper games. Sits at z-40 so it
 * overlays the global navbar (mirroring the Analyser session bar).
 *
 *   left:    back button + game title
 *   center:  optional status text
 *   right:   arbitrary content (timer, focus badge, shot counter, ...)
 */
export default function GameTopBar({
  title,
  right,
  // Where the back button navigates to. Defaults to /game-arena so
  // games go back to the Arena home; pass "/" for the games index.
  backTo = '/game-arena',
  backLabel = 'Anchora',
}) {
  const navigate = useNavigate()

  return (
    <div className="fixed inset-x-0 top-0 z-40 surface-flat border-b border-rule">
      <div className="mx-auto grid w-[min(1200px,94%)] grid-cols-[1fr_auto_1fr] items-center gap-4 py-4">
        {/* Left: back link */}
        <div className="flex min-w-0 items-center">
          <button
            type="button"
            onClick={() => navigate(backTo)}
            className="inline-flex items-center gap-2 text-muted transition-colors hover:text-ink"
            style={{
              fontFamily: '"DM Mono", monospace',
              fontSize: '0.8rem',
              letterSpacing: '0.04em',
            }}
          >
            <span aria-hidden="true">&larr;</span> {backLabel}
          </button>
        </div>

        {/* Center: title */}
        {title ? (
          <div
            className="truncate text-center text-ink"
            style={{
              fontFamily: '"Space Grotesk", sans-serif',
              fontWeight: 600,
              fontSize: '1rem',
              letterSpacing: '-0.005em',
            }}
          >
            {title}
          </div>
        ) : (
          <div />
        )}

        {/* Right slot */}
        <div className="flex items-center justify-end gap-4">{right}</div>
      </div>
    </div>
  )
}

/**
 * A small "FOCUS NN" pill that re-colors itself based on the current
 * focus score. Reused by Racer + Sniper top bars.
 */
export function FocusBadge({ score }) {
  const safeScore = score ?? 0
  const color = focusInk(safeScore)
  return (
    <div
      className="flex items-center gap-2 rounded-full border bg-cream-light"
      style={{
        borderColor: color,
        padding: '0.3rem 0.7rem',
        transition: 'border-color 800ms ease, color 800ms ease',
      }}
    >
      <span
        aria-hidden="true"
        className="inline-block h-1.5 w-1.5 rounded-full"
        style={{
          backgroundColor: color,
          transition: 'background-color 800ms ease',
        }}
      />
      <span
        className="uppercase"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.7rem',
          letterSpacing: '0.18em',
          color: '#7a6f63',
        }}
      >
        Focus
      </span>
      <span
        className="tabular-nums"
        style={{
          fontFamily: '"Space Grotesk", sans-serif',
          fontWeight: 600,
          fontSize: '0.95rem',
          color: color,
          fontVariantNumeric: 'tabular-nums',
          transition: 'color 800ms ease',
          minWidth: '1.6rem',
          textAlign: 'right',
        }}
      >
        {safeScore}
      </span>
    </div>
  )
}

export function CountdownPill({ secondsRemaining }) {
  const m = Math.max(0, Math.floor(secondsRemaining / 60))
  const s = Math.max(0, Math.floor(secondsRemaining % 60))
  const text = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  return (
    <div
      className="tabular-nums"
      style={{
        fontFamily: '"Space Grotesk", sans-serif',
        fontWeight: 600,
        fontSize: '1.5rem',
        lineHeight: 1,
        color: '#1a1a1a',
        letterSpacing: '-0.02em',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {text}
    </div>
  )
}

export function ShotsPill({ shotsTaken, totalShots }) {
  return (
    <div
      className="rounded-full border border-rule px-3 py-1 text-ink"
      style={{
        fontFamily: '"DM Mono", monospace',
        fontSize: '0.8rem',
        letterSpacing: '0.04em',
      }}
    >
      Shots: <span className="tabular-nums">{shotsTaken}</span>/{totalShots}
    </div>
  )
}
