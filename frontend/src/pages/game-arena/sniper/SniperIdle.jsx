import { SNIPER_TOTAL_SHOTS } from '../utils.js'

export default function SniperIdle({ onStart, onBack }) {
  return (
    <section className="mx-auto flex w-[min(640px,94%)] flex-col items-center text-center">
      <div className="card mt-6 w-full p-10">
        <div
          className="uppercase text-muted"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.7rem',
            letterSpacing: '0.22em',
          }}
        >
          precision training
        </div>
        <h1
          className="mt-3 text-ink"
          style={{
            fontFamily: '"Space Grotesk", sans-serif',
            fontWeight: 600,
            fontSize: 'clamp(2rem, 4vw, 2.6rem)',
            letterSpacing: '-0.02em',
          }}
        >
          Sniper Focus
        </h1>
        <p
          className="mx-auto mt-3 max-w-md text-muted"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.85rem',
            lineHeight: 1.6,
            letterSpacing: '0.02em',
          }}
        >
          Focus sharpens your crosshair. Click to shoot when locked on target.{' '}
          {SNIPER_TOTAL_SHOTS} shots total.
        </p>
        <button
          type="button"
          onClick={onStart}
          className="mt-8 rounded-xl px-8 py-3 transition-colors duration-200"
          style={{
            fontFamily: '"Space Grotesk", sans-serif',
            fontWeight: 500,
            fontSize: '1rem',
            backgroundColor: '#1a1a1a',
            color: '#ffffff',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#2c2c2c'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#1a1a1a'
          }}
        >
          Start Game
        </button>
        <p
          className="mt-3 text-faded"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.7rem',
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
          }}
        >
          {SNIPER_TOTAL_SHOTS} shots · precision matters
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-6 inline-flex items-center gap-2 text-faded transition-colors hover:text-ink"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.75rem',
            letterSpacing: '0.04em',
          }}
        >
          <span aria-hidden="true">&larr;</span> Back to Games
        </button>
      </div>
    </section>
  )
}
