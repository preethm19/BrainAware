import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useFocusScore from '../hooks/useFocusScore.js'
import { useHardware } from '../context/HardwareContext.jsx'
import { API_BASE, getUserId } from '../lib/apiConfig.js'

// ─── openers ────────────────────────────────────────────────────────

// One static opening line per derived state. Shown without an API call
// so the chat feels instant. After that, every reply comes from the
// LangGraph + Groq agent on the backend (POST /api/chat).

const OPENERS = {
  focused:
    "Your focus is strong right now. What are you working on? I'm here if you need to think out loud.",
  relaxed:
    "You seem calm today. This is a good time to reflect. What's on your mind?",
  stressed:
    "I can sense some tension in your signal. Take a breath. What's going on?",
}

// Per-message timeout for /api/chat. Groq is fast, but be defensive.
const CHAT_TIMEOUT_MS = 20000

// ─── helpers ────────────────────────────────────────────────────────────────

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v))
}

function deriveState({ focus, calm, stress }) {
  if (stress >= focus && stress >= calm) return 'stressed'
  if (focus >= calm) return 'focused'
  return 'relaxed'
}

const STATE_META = {
  focused: { emoji: '🧠', label: 'FOCUSED', color: '#4a7c59' },
  relaxed: { emoji: '😌', label: 'RELAXED', color: '#7a6f63' },
  stressed: { emoji: '😤', label: 'STRESSED', color: '#c47a5a' },
}

// ─── small components ───────────────────────────────────────────────────────

function StateBar({ label, value, color }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
      <span
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.78rem',
          color: '#7a6f63',
          letterSpacing: '0.04em',
          width: 60,
        }}
      >
        {label}
      </span>
      <div
        style={{
          flex: 1,
          height: 6,
          backgroundColor: '#d4c9b8',
          borderRadius: 3,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${value}%`,
            height: '100%',
            backgroundColor: color,
            transition: 'width 0.6s ease',
          }}
        />
      </div>
      <span
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.85rem',
          color: '#1a1a1a',
          width: 30,
          textAlign: 'right',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}
      </span>
    </div>
  )
}

function TypingDots() {
  return (
    <span aria-label="typing" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
      <span className="typing-dot" style={{ animationDelay: '0s' }} />
      <span className="typing-dot" style={{ animationDelay: '0.2s' }} />
      <span className="typing-dot" style={{ animationDelay: '0.4s' }} />
    </span>
  )
}

// ─── main page ──────────────────────────────────────────────────────────────

export default function Chatbot() {
  const navigate = useNavigate()
  const focusScore = useFocusScore(true)
  const { hardwareConnected, usingSimulation, backendOnline, chatConfigured } =
    useHardware()

  // Derived metrics. Recompute on a 3s rhythm so the panel feels stable.
  const [metrics, setMetrics] = useState(() => {
    const focus = clamp(Math.round(focusScore), 0, 100)
    const calm = clamp(Math.round(100 - (focusScore * 0.3 + Math.random() * 20)), 0, 100)
    const stress = clamp(Math.round(100 - focusScore + Math.random() * 15), 0, 100)
    return { focus, calm, stress }
  })

  useEffect(() => {
    const id = setInterval(() => {
      const focus = clamp(Math.round(focusScore), 0, 100)
      const calm = clamp(Math.round(100 - (focusScore * 0.3 + Math.random() * 20)), 0, 100)
      const stress = clamp(Math.round(100 - focusScore + Math.random() * 15), 0, 100)
      setMetrics({ focus, calm, stress })
    }, 3000)
    return () => clearInterval(id)
  }, [focusScore])

  const stateKey = useMemo(() => deriveState(metrics), [metrics])
  const stateRef = useRef(stateKey)
  stateRef.current = stateKey
  const meta = STATE_META[stateKey]

  // Chat state. Each entry: { id, role: 'user' | 'ai' | 'typing', content, timestamp }
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const messagesEndRef = useRef(null)

  const typing = messages.some((m) => m.role === 'typing')

  function makeId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  }

  // Send opening message after a 1200ms typing pause.
  useEffect(() => {
    const opener = OPENERS[stateRef.current] || OPENERS.relaxed
    const typingId = makeId()
    setMessages([{ id: typingId, role: 'typing', content: '', timestamp: Date.now() }])
    const t = setTimeout(() => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === typingId
            ? { id: typingId, role: 'ai', content: opener, timestamp: Date.now() }
            : m
        )
      )
    }, 1200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Autoscroll to bottom on every messages update.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function send() {
    const value = draft
    if (!value || !value.trim()) return
    const text = value.trim()
    const userMsg = {
      id: makeId(),
      role: 'user',
      content: text,
      timestamp: Date.now(),
    }
    const typingId = makeId()
    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: typingId, role: 'typing', content: '', timestamp: Date.now() },
    ])
    setDraft('')

    // Resolve the typing bubble with either the real Groq reply or a
    // graceful error message so the conversation never silently stalls.
    const finalize = (content) =>
      setMessages((prev) =>
        prev.map((m) =>
          m.id === typingId
            ? { id: typingId, role: 'ai', content, timestamp: Date.now() }
            : m,
        ),
      )

    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), CHAT_TIMEOUT_MS)
    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, user_id: getUserId() }),
        signal: ctrl.signal,
      })
      clearTimeout(timer)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      finalize(
        data?.reply ||
          "I'm here — but I didn't catch a reply just now. Try again?",
      )
    } catch (err) {
      clearTimeout(timer)
      const aborted = err?.name === 'AbortError'
      finalize(
        aborted
          ? '⚠️ That took too long to come back. Mind trying again?'
          : '⚠️ I can\'t reach the chat backend right now. Make sure the Anchora server is running and `GROQ_API_KEY` is set.',
      )
    }
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  return (
    <section className="mx-auto w-[min(1200px,94%)]">
      {/* Back link */}
      <div className="mb-6">
        <button
          type="button"
          onClick={() => navigate('/')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.85rem',
            letterSpacing: '0.04em',
            color: '#7a6f63',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = '#1a1a1a')}
          onMouseLeave={(e) => (e.currentTarget.style.color = '#7a6f63')}
        >
          <span aria-hidden="true">&larr;</span> Anchora
        </button>
      </div>

      {/* Two-column layout */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 35fr) minmax(0, 65fr)',
          gap: '1.25rem',
          alignItems: 'stretch',
          minHeight: '70vh',
        }}
        className="reports-grid"
      >
        {/* LEFT — Brain State Panel */}
        <div className="card p-6" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <h2
                style={{
                  fontFamily: '"Space Grotesk", sans-serif',
                  fontWeight: 600,
                  fontSize: '1.25rem',
                  color: '#1a1a1a',
                  letterSpacing: '-0.01em',
                }}
              >
                Brain State
              </h2>
              <p
                style={{
                  fontFamily: '"DM Mono", monospace',
                  fontSize: '0.78rem',
                  color: '#7a6f63',
                  marginTop: '0.2rem',
                  letterSpacing: '0.04em',
                }}
              >
                Live reading
              </p>
            </div>
            {(() => {
              // Three states the user actually cares about:
              //   1. EEG live          → "Live"      green
              //   2. backend up, no HW → "Simulated" amber
              //   3. backend offline   → "Offline"   muted
              let label = 'Offline'
              let color = '#a89880'
              if (hardwareConnected) {
                label = 'Live'
                color = '#4a7c59'
              } else if (usingSimulation) {
                label = 'Simulated'
                color = '#c47a5a'
              } else if (backendOnline) {
                label = chatConfigured ? 'Online' : 'Chat offline'
                color = chatConfigured ? '#7a6f63' : '#a89880'
              }
              return (
                <span
                  style={{
                    fontFamily: '"DM Mono", monospace',
                    fontSize: '0.7rem',
                    color,
                    backgroundColor: '#faf7f2',
                    border: '1px solid #d4c9b8',
                    borderRadius: 999,
                    padding: '0.2rem 0.6rem',
                    letterSpacing: '0.06em',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    transition: 'color 600ms ease',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      backgroundColor: color,
                      transition: 'background-color 600ms ease',
                    }}
                  />
                  {label}
                </span>
              )
            })()}
          </div>

          {/* Current state display */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '1.75rem 0 1.5rem',
            }}
          >
            <div style={{ fontSize: '3.6rem', lineHeight: 1, marginBottom: '0.65rem' }}>
              {meta.emoji}
            </div>
            <div
              style={{
                fontFamily: '"Space Grotesk", sans-serif',
                fontWeight: 700,
                fontSize: '1.8rem',
                color: meta.color,
                letterSpacing: '0.02em',
                transition: 'color 1s ease',
              }}
            >
              {meta.label}
            </div>
            <div
              style={{
                fontFamily: '"DM Mono", monospace',
                fontSize: '0.85rem',
                color: '#7a6f63',
                marginTop: '0.4rem',
                letterSpacing: '0.04em',
              }}
            >
              Focus: {metrics.focus}
            </div>
          </div>

          <div style={{ borderTop: '1px solid #d4c9b8', margin: '0.5rem 0 1.25rem' }} />

          {/* Three indicator bars */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <StateBar label="Focus" value={metrics.focus} color="#4a7c59" />
            <StateBar label="Calm" value={metrics.calm} color="#7a6f63" />
            <StateBar label="Stress" value={metrics.stress} color="#c47a5a" />
          </div>
        </div>

        {/* RIGHT — Chat Interface */}
        <div
          className="card"
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.85rem',
              padding: '1.25rem 1.5rem',
              borderBottom: '1px solid #d4c9b8',
            }}
          >
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: '50%',
                backgroundColor: '#4a7c59',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: '"Space Grotesk", sans-serif',
                fontWeight: 600,
                fontSize: '1.05rem',
                letterSpacing: '0.02em',
              }}
              aria-hidden="true"
            >
              A
            </div>
            <div>
              <div
                style={{
                  fontFamily: '"Space Grotesk", sans-serif',
                  fontWeight: 600,
                  fontSize: '1.1rem',
                  color: '#1a1a1a',
                  letterSpacing: '-0.01em',
                }}
              >
                AI Companion
              </div>
              <div
                style={{
                  fontFamily: '"DM Mono", monospace',
                  fontSize: '0.78rem',
                  color: '#7a6f63',
                  letterSpacing: '0.04em',
                }}
              >
                Talk. Breathe. Reflect.
              </div>
            </div>
          </div>

          {/* Messages */}
          <div
            style={{
              flexGrow: 1,
              overflowY: 'auto',
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
            }}
          >
            {messages.map((m) => (
              <MessageBubble key={m.id} role={m.role} text={m.content} />
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div
            style={{
              borderTop: '1px solid #d4c9b8',
              padding: '1rem',
              display: 'flex',
              gap: '0.6rem',
              alignItems: 'center',
            }}
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Type something..."
              style={{
                flex: 1,
                backgroundColor: '#faf7f2',
                border: '1.5px solid #d4c9b8',
                borderRadius: 12,
                padding: '0.75rem 1rem',
                fontFamily: '"DM Mono", monospace',
                fontSize: '0.9rem',
                color: '#1a1a1a',
                outline: 'none',
                letterSpacing: '0.02em',
              }}
              onFocus={(e) => (e.currentTarget.style.borderColor = '#a89880')}
              onBlur={(e) => (e.currentTarget.style.borderColor = '#d4c9b8')}
            />
            <button
              type="button"
              onClick={send}
              disabled={!draft.trim() || typing}
              className="press-effect"
              style={{
                backgroundColor: '#1a1a1a',
                color: '#ffffff',
                fontFamily: '"Space Grotesk", sans-serif',
                fontWeight: 500,
                fontSize: '1rem',
                borderRadius: 12,
                padding: '0.75rem 1.1rem',
                border: 'none',
                cursor: !draft.trim() || typing ? 'not-allowed' : 'pointer',
                opacity: !draft.trim() || typing ? 0.55 : 1,
                transition: 'opacity 0.2s ease, background-color 0.2s ease',
              }}
            >
              →
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

function MessageBubble({ role, text }) {
  if (role === 'typing') {
    return (
      <div className="msg-in-typing" style={{ alignSelf: 'flex-start', maxWidth: '80%' }}>
        <div
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.75rem',
            color: '#a89880',
            marginBottom: '0.25rem',
            letterSpacing: '0.04em',
          }}
        >
          Anchora
        </div>
        <div
          style={{
            backgroundColor: '#faf7f2',
            border: '1.5px solid #d4c9b8',
            borderRadius: '16px 16px 16px 4px',
            padding: '0.75rem 1rem',
            display: 'inline-block',
          }}
        >
          <TypingDots />
        </div>
      </div>
    )
  }
  if (role === 'user') {
    return (
      <div className="msg-in-user" style={{ alignSelf: 'flex-end', maxWidth: '80%' }}>
        <div
          style={{
            backgroundColor: '#1a1a1a',
            color: '#ffffff',
            borderRadius: '16px 16px 4px 16px',
            padding: '0.75rem 1rem',
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.9rem',
            lineHeight: 1.5,
            letterSpacing: '0.01em',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {text}
        </div>
      </div>
    )
  }
  return (
    <div className="msg-in-ai" style={{ alignSelf: 'flex-start', maxWidth: '80%' }}>
      <div
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.75rem',
          color: '#a89880',
          marginBottom: '0.25rem',
          letterSpacing: '0.04em',
        }}
      >
        Anchora
      </div>
      <div
        style={{
          backgroundColor: '#faf7f2',
          border: '1.5px solid #d4c9b8',
          borderRadius: '16px 16px 16px 4px',
          padding: '0.75rem 1rem',
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.9rem',
          color: '#1a1a1a',
          lineHeight: 1.55,
          letterSpacing: '0.01em',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        {text}
      </div>
    </div>
  )
}
