import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

const PRESETS = [25, 45, 60]
const MAX_MINUTES = 240

export default function IdleView({ onBegin }) {
  const navigate = useNavigate()
  const [selected, setSelected] = useState(25)
  const [custom, setCustom] = useState('')

  const customNum = parseInt(custom, 10)
  const customValid = Number.isFinite(customNum) && customNum > 0 && customNum <= MAX_MINUTES
  const minutes = custom.length > 0 && customValid ? customNum : selected
  const canBegin = minutes > 0

  function handlePreset(m) {
    setSelected(m)
    setCustom('')
  }

  function handleCustom(e) {
    // Strip non-digit input so the field can only ever hold a positive integer.
    const v = e.target.value.replace(/[^\d]/g, '').slice(0, 3)
    setCustom(v)
  }

  function handleBegin() {
    if (canBegin) onBegin(minutes)
  }

  const presetActive = (m) => custom.length === 0 && selected === m

  return (
    <section className="mx-auto flex w-[min(640px,94%)] flex-col items-center text-center animate-fade-in-up">
      {/* Back link */}
      <div className="mb-10 flex w-full items-center justify-start">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-muted transition-colors hover:text-ink"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.8rem',
            letterSpacing: '0.04em',
          }}
        >
          <span aria-hidden="true">&larr;</span> Anchora
        </button>
      </div>

      <h1
        className="text-ink"
        style={{
          fontFamily: '"Space Grotesk", sans-serif',
          fontWeight: 600,
          fontSize: 'clamp(2rem, 4.5vw, 3rem)',
          lineHeight: 1.1,
          letterSpacing: '-0.02em',
        }}
      >
        Study Session
      </h1>
      <p
        className="mt-3 text-muted"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.9rem',
          letterSpacing: '0.04em',
        }}
      >
        How long will you focus today?
      </p>

      {/* Preset pills */}
      <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
        {PRESETS.map((m) => {
          const active = presetActive(m)
          return (
            <button
              key={m}
              type="button"
              onClick={() => handlePreset(m)}
              className="rounded-full border px-5 py-2 transition-colors duration-200"
              style={{
                fontFamily: '"DM Mono", monospace',
                fontSize: '0.85rem',
                letterSpacing: '0.04em',
                borderWidth: '1.5px',
                borderColor: active ? '#1a1a1a' : '#d4c9b8',
                backgroundColor: active ? '#1a1a1a' : 'transparent',
                color: active ? '#ffffff' : '#1a1a1a',
              }}
            >
              {m} min
            </button>
          )
        })}
      </div>

      {/* Custom input */}
      <div className="mt-7 flex flex-col items-center gap-2">
        <label
          htmlFor="custom-minutes"
          className="text-muted"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.75rem',
            letterSpacing: '0.06em',
          }}
        >
          or enter custom minutes
        </label>
        <div className="flex items-center gap-2">
          <input
            id="custom-minutes"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={custom}
            onChange={handleCustom}
            placeholder="e.g. 30"
            className="rounded-full text-center transition-colors focus:border-ink focus:outline-none"
            style={{
              fontFamily: '"DM Mono", monospace',
              fontSize: '0.85rem',
              borderWidth: '1.5px',
              borderStyle: 'solid',
              borderColor: '#d4c9b8',
              backgroundColor: 'transparent',
              color: '#1a1a1a',
              padding: '0.5rem 1.25rem',
              width: '7.5rem',
            }}
          />
          <span
            className="text-faded"
            style={{
              fontFamily: '"DM Mono", monospace',
              fontSize: '0.75rem',
              letterSpacing: '0.06em',
            }}
          >
            min
          </span>
        </div>
        {custom.length > 0 && !customValid && (
          <span
            style={{
              fontFamily: '"DM Mono", monospace',
              fontSize: '0.7rem',
              color: '#c47a5a',
              letterSpacing: '0.04em',
            }}
          >
            enter 1 — {MAX_MINUTES}
          </span>
        )}
      </div>

      {/* Begin button */}
      <button
        type="button"
        onClick={handleBegin}
        disabled={!canBegin}
        className="press-effect mt-12 rounded-xl px-8 py-3 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
        style={{
          fontFamily: '"Space Grotesk", sans-serif',
          fontWeight: 500,
          fontSize: '1rem',
          letterSpacing: '0.01em',
          backgroundColor: '#1a1a1a',
          color: '#ffffff',
        }}
        onMouseEnter={(e) => {
          if (!e.currentTarget.disabled) e.currentTarget.style.backgroundColor = '#2c2c2c'
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = '#1a1a1a'
        }}
      >
        Begin Session
      </button>

      <p
        className="mt-4 text-faded"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.7rem',
          letterSpacing: '0.18em',
          textTransform: 'uppercase',
        }}
      >
        {minutes} min &middot; ready when you are
      </p>
    </section>
  )
}
