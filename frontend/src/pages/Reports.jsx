import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchAllSessions } from '../lib/sessionsApi.js'

// ─── fallback data ───────────────────────────────────────────────────────────────
//
// Shown when the backend is offline or no sessions have been recorded
// yet, so the page never looks empty during demos / first-run.

const MOCK_SESSIONS = [
  {
    id: 1,
    date: 'May 5',
    duration: 25,
    score: 72,
    focusedMin: 18,
    avgAttention: 72,
    peak: 89,
    distractions: 2,
    timeline: [
      72, 78, 65, 70, 82, 75, 60, 55, 68, 80, 88, 85, 72, 50, 45, 62, 78, 82, 80, 75, 70, 68, 65, 60, 58,
    ],
  },
  {
    id: 2,
    date: 'May 6',
    duration: 45,
    score: 58,
    focusedMin: 24,
    avgAttention: 58,
    peak: 81,
    distractions: 5,
    timeline: [
      62, 70, 75, 80, 78, 65, 50, 40, 35, 48, 62, 70, 72, 68, 55, 42, 38, 30, 45, 60, 72, 81, 75, 65, 50,
      45, 38, 42, 55, 68, 72, 65, 50, 45, 40, 35, 50, 62, 70, 65, 58, 52, 48, 60, 72,
    ],
  },
  {
    id: 3,
    date: 'May 7',
    duration: 25,
    score: 81,
    focusedMin: 21,
    avgAttention: 81,
    peak: 94,
    distractions: 1,
    timeline: [
      78, 82, 85, 88, 92, 94, 90, 85, 80, 78, 82, 88, 92, 89, 85, 78, 70, 65, 75, 82, 88, 90, 87, 84, 80,
    ],
  },
  {
    id: 4,
    date: 'May 8',
    duration: 60,
    score: 64,
    focusedMin: 38,
    avgAttention: 64,
    peak: 88,
    distractions: 4,
    timeline: Array.from({ length: 60 }, (_, i) => {
      const base = 65 + Math.sin(i * 0.4) * 18
      const dip = i === 12 || i === 28 || i === 41 || i === 53 ? -25 : 0
      return Math.max(20, Math.min(95, Math.round(base + dip + (i % 3) * 2)))
    }),
  },
]

const MOCK_GAMES = [
  {
    id: 'racer',
    label: 'The Racer',
    avgFocus: 74,
    sessions: 6,
    color: '#4a7c59',
    Icon: RunnerIcon,
    available: true,
  },
  {
    id: 'sniper',
    label: 'Sniper Focus',
    avgFocus: 68,
    sessions: 4,
    color: '#c47a5a',
    Icon: CrosshairIcon,
    available: true,
  },
  {
    id: 'summit',
    label: 'Summit Climb',
    avgFocus: 0,
    sessions: 0,
    color: '#a89880',
    Icon: MountainIcon,
    available: false,
  },
]

// ─── backend record → display row mappers ───────────────────────────────────

// Subsample an array down to `target` evenly-spaced points so the
// timeline strip has a consistent number of cells regardless of
// session length.
function subsample(arr, target) {
  if (!Array.isArray(arr) || arr.length === 0) return []
  if (arr.length <= target) return arr.slice()
  const out = new Array(target)
  for (let i = 0; i < target; i++) {
    out[i] = arr[Math.floor((i * arr.length) / target)]
  }
  return out
}

function formatDate(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return '—'
  }
}

function mapStudyRecord(record, idx) {
  const elapsed = record.actualElapsedSeconds || record.selectedSeconds || 0
  const samples = Array.isArray(record.samples) ? record.samples : []
  const timeline = subsample(
    samples.map((s) => Math.round(s.focusScore ?? 0)),
    25,
  )
  return {
    id: record.id || `study-${idx}`,
    date: formatDate(record.completedAt || record.saved_at),
    duration: Math.max(1, Math.round(elapsed / 60)),
    score: Math.round(record.averageScore ?? 0),
    focusedMin: Math.round((record.focusedSeconds ?? 0) / 60),
    avgAttention: Math.round(record.averageScore ?? 0),
    peak: Math.round(record.peakScore ?? 0),
    distractions: record.distractedRuns ?? 0,
    timeline: timeline.length > 0 ? timeline : [50],
  }
}

// Aggregate per-game stats from a list of game records. Each record's
// payload was wrapped with `{ game: 'racer' | 'sniper', ... }` by
// `saveGameRun()` on the frontend.
function aggregateGames(records) {
  const byGame = { racer: [], sniper: [] }
  for (const r of records || []) {
    const key = r.game === 'sniper' ? 'sniper' : r.game === 'racer' ? 'racer' : null
    if (key) byGame[key].push(r)
  }

  function avg(key, valueFn) {
    const items = byGame[key]
    if (items.length === 0) return 0
    const sum = items.reduce((acc, x) => acc + (valueFn(x) || 0), 0)
    return Math.round(sum / items.length)
  }

  return [
    {
      id: 'racer',
      label: 'The Racer',
      // Racer report has `averageFocus` (see RacerGame.finalize).
      avgFocus: avg('racer', (x) => x.averageFocus),
      sessions: byGame.racer.length,
      color: '#4a7c59',
      Icon: RunnerIcon,
      available: true,
    },
    {
      id: 'sniper',
      // Sniper has totalScore (0-100) which doubles as a focus proxy.
      label: 'Sniper Focus',
      avgFocus: avg('sniper', (x) => x.totalScore ?? x.averageFocus),
      sessions: byGame.sniper.length,
      color: '#c47a5a',
      Icon: CrosshairIcon,
      available: true,
    },
    {
      id: 'summit',
      label: 'Summit Climb',
      avgFocus: 0,
      sessions: 0,
      color: '#a89880',
      Icon: MountainIcon,
      available: false,
    },
  ]
}

// ─── helpers ────────────────────────────────────────────────────────────────

function scoreColor(v) {
  if (v > 65) return '#4a7c59'
  if (v >= 35) return '#c47a5a'
  return '#8b2a2a'
}

// ─── icons ──────────────────────────────────────────────────────────────────

function RunnerIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="14" cy="5" r="2" stroke="#1a1a1a" strokeWidth="1.5" />
      <path
        d="M8 21l3-5 2-3 4 1 2 4M7 11l3-2 4 1 3 3"
        stroke="#1a1a1a"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function CrosshairIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="7" stroke="#1a1a1a" strokeWidth="1.5" />
      <line x1="12" y1="2" x2="12" y2="6" stroke="#1a1a1a" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="12" y1="18" x2="12" y2="22" stroke="#1a1a1a" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="2" y1="12" x2="6" y2="12" stroke="#1a1a1a" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="18" y1="12" x2="22" y2="12" stroke="#1a1a1a" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="12" cy="12" r="1.5" fill="#1a1a1a" />
    </svg>
  )
}

function MountainIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path
        d="M3 20l6-10 4 6 3-4 5 8H3z"
        stroke="#a89880"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// ─── reusable subcomponents ─────────────────────────────────────────────────

function FocusTimeline({ values, height = 8 }) {
  return (
    <div
      style={{
        display: 'flex',
        width: '100%',
        height,
        borderRadius: 4,
        overflow: 'hidden',
        border: '1px solid #d4c9b8',
        backgroundColor: '#f5f0e8',
      }}
    >
      {values.map((v, i) => (
        <div
          key={i}
          title={`${v}`}
          style={{
            flex: 1,
            backgroundColor: scoreColor(v),
            opacity: 0.85,
          }}
        />
      ))}
    </div>
  )
}

function StatPill({ children }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.5rem',
        backgroundColor: '#faf7f2',
        border: '1.5px solid #d4c9b8',
        borderRadius: 999,
        padding: '0.4rem 1rem',
        fontFamily: '"DM Mono", monospace',
        fontSize: '0.8rem',
        color: '#7a6f63',
        letterSpacing: '0.02em',
      }}
    >
      {children}
    </span>
  )
}

function CompactMetric({ label, value, sub }) {
  return (
    <div
      style={{
        backgroundColor: '#faf7f2',
        border: '1px solid #d4c9b8',
        borderRadius: 10,
        padding: '0.85rem 1rem',
      }}
    >
      <div
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.65rem',
          letterSpacing: '0.18em',
          textTransform: 'uppercase',
          color: '#7a6f63',
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontFamily: '"Space Grotesk", sans-serif',
          fontWeight: 600,
          fontSize: '1.4rem',
          color: '#1a1a1a',
          letterSpacing: '-0.01em',
          marginTop: '0.25rem',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}
      </div>
      {sub && (
        <div
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.7rem',
            color: '#a89880',
            marginTop: '0.15rem',
          }}
        >
          {sub}
        </div>
      )}
    </div>
  )
}

// ─── main page ──────────────────────────────────────────────────────────────

export default function Reports() {
  const navigate = useNavigate()
  const [expandedId, setExpandedId] = useState(null)
  const [sessions, setSessions] = useState(MOCK_SESSIONS)
  const [games, setGames] = useState(MOCK_GAMES)
  // 'live' | 'demo' — drives the small badge in the header.
  const [dataSource, setDataSource] = useState('demo')

  // Fetch on mount. Falls back silently to mock data if the backend is
  // offline or has no records yet, so the page is never empty.
  useEffect(() => {
    let cancelled = false
    async function load() {
      const data = await fetchAllSessions()
      if (cancelled || !data) return
      const studies = data.studies || []
      const gameRecords = data.games || []
      const haveAny = studies.length > 0 || gameRecords.length > 0
      if (!haveAny) return // keep MOCK as a friendly first-run experience
      setSessions(studies.map(mapStudyRecord))
      setGames(aggregateGames(gameRecords))
      setDataSource('live')
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  const totalSessions = sessions.length + games.reduce((s, g) => s + g.sessions, 0)
  const totalFocusMin = sessions.reduce((s, x) => s + (x.focusedMin || 0), 0)
  const focusH = Math.floor(totalFocusMin / 60)
  const focusM = totalFocusMin % 60
  const avgAttention =
    sessions.length > 0
      ? Math.round(
          sessions.reduce((s, x) => s + (x.avgAttention || 0), 0) / sessions.length,
        )
      : 0
  const weekAvg = avgAttention

  return (
    <section className="mx-auto w-[min(960px,94%)] fade-up">
      {/* Back link */}
      <div className="mb-8">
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

      {/* Heading */}
      <div className="text-center">
        <h1
          style={{
            fontFamily: '"Space Grotesk", sans-serif',
            fontWeight: 600,
            fontSize: 'clamp(2.2rem, 4.5vw, 3rem)',
            color: '#1a1a1a',
            letterSpacing: '-0.02em',
          }}
        >
          Your Reports
        </h1>
        <p
          className="mt-3"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.95rem',
            color: '#7a6f63',
            letterSpacing: '0.02em',
          }}
        >
          Track your progress over time.
        </p>
        {/* Subtle indicator so the user knows whether the rows below
            come from their actual saved sessions or are first-run demo
            data. Green = live; muted = demo. */}
        <div
          className="mt-3"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.7rem',
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: dataSource === 'live' ? '#4a7c59' : '#a89880',
            border: `1px solid ${dataSource === 'live' ? '#4a7c59' : '#d4c9b8'}`,
            backgroundColor: '#faf7f2',
            borderRadius: 999,
            padding: '0.2rem 0.7rem',
            transition: 'color 600ms ease, border-color 600ms ease',
          }}
        >
          <span
            style={{
              display: 'inline-block',
              width: 6,
              height: 6,
              borderRadius: '50%',
              backgroundColor: dataSource === 'live' ? '#4a7c59' : '#a89880',
              transition: 'background-color 600ms ease',
            }}
          />
          {dataSource === 'live' ? 'Live data' : 'Demo data'}
        </div>
      </div>

      {/* SECTION 3 — Overall stat pills */}
      <div
        className="mt-8 flex flex-wrap items-center justify-center"
        style={{ gap: '2rem' }}
      >
        <div className="stagger-item" style={{ '--i': 0 }}>
          <StatPill>
            <span aria-hidden="true">🧠</span>
            <span style={{ color: '#1a1a1a' }}>{totalSessions}</span> Total Sessions
          </StatPill>
        </div>
        <div className="stagger-item" style={{ '--i': 1 }}>
          <StatPill>
            <span aria-hidden="true">⏱</span>
            <span style={{ color: '#1a1a1a' }}>
              {focusH}h {focusM}min
            </span>{' '}
            Focus Time
          </StatPill>
        </div>
        <div className="stagger-item" style={{ '--i': 2 }}>
          <StatPill>
            <span aria-hidden="true">📈</span>
            avg <span style={{ color: '#1a1a1a' }}>{avgAttention}</span> Attention
          </StatPill>
        </div>
      </div>

      {/* SECTION 1 — Analyser sessions */}
      <div className="card mt-10 p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <h2
            style={{
              fontFamily: '"Space Grotesk", sans-serif',
              fontWeight: 600,
              fontSize: '1.4rem',
              color: '#1a1a1a',
              letterSpacing: '-0.01em',
            }}
          >
            Study Sessions
          </h2>
          <span
            style={{
              fontFamily: '"DM Mono", monospace',
              fontSize: '0.75rem',
              color: '#7a6f63',
              backgroundColor: '#f5f0e8',
              border: '1px solid #d4c9b8',
              borderRadius: 999,
              padding: '0.2rem 0.75rem',
              letterSpacing: '0.06em',
            }}
          >
            {sessions.length} sessions
          </span>
        </div>

        <div className="mt-5" style={{ display: 'flex', flexDirection: 'column' }}>
          {sessions.map((s, idx) => {
            const isExpanded = expandedId === s.id
            return (
              <div
                key={s.id}
                style={{
                  borderTop: idx === 0 ? 'none' : '1px solid #d4c9b8',
                  padding: '1rem 0',
                }}
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : s.id)}
                  style={{
                    width: '100%',
                    display: 'grid',
                    gridTemplateColumns: '160px 1fr 70px',
                    alignItems: 'center',
                    gap: '1.25rem',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    padding: 0,
                    textAlign: 'left',
                  }}
                >
                  <div
                    style={{
                      fontFamily: '"DM Mono", monospace',
                      fontSize: '0.9rem',
                      color: '#1a1a1a',
                      letterSpacing: '0.02em',
                    }}
                  >
                    {s.date} <span style={{ color: '#a89880' }}>·</span> {s.duration} min
                  </div>
                  <FocusTimeline values={s.timeline} />
                  <div
                    style={{
                      fontFamily: '"Space Grotesk", sans-serif',
                      fontWeight: 600,
                      fontSize: '1.6rem',
                      color: scoreColor(s.score),
                      textAlign: 'right',
                      fontVariantNumeric: 'tabular-nums',
                      letterSpacing: '-0.01em',
                    }}
                  >
                    {s.score}
                  </div>
                </button>

                {isExpanded && (
                  <div
                    className="mt-4"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1rem',
                      paddingLeft: '0.25rem',
                    }}
                  >
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                        gap: '0.75rem',
                      }}
                    >
                      <CompactMetric label="Focused Time" value={`${s.focusedMin} min`} />
                      <CompactMetric label="Avg Attention" value={s.avgAttention} />
                      <CompactMetric label="Peak Focus" value={s.peak} />
                      <CompactMetric label="Distracted Periods" value={s.distractions} />
                    </div>
                    <div>
                      <div
                        style={{
                          fontFamily: '"DM Mono", monospace',
                          fontSize: '0.7rem',
                          letterSpacing: '0.18em',
                          textTransform: 'uppercase',
                          color: '#7a6f63',
                          marginBottom: '0.5rem',
                        }}
                      >
                        Full Focus Timeline
                      </div>
                      <FocusTimeline values={s.timeline} height={14} />
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Trend line */}
        <div
          className="mt-6"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.85rem',
            color: '#4a7c59',
            letterSpacing: '0.02em',
          }}
        >
          Your average attention this week: {weekAvg} <span aria-hidden="true">·</span> ↑ improving
        </div>
      </div>

      {/* SECTION 2 — Game performance */}
      <div className="card mt-6 p-6 sm:p-8">
        <h2
          style={{
            fontFamily: '"Space Grotesk", sans-serif',
            fontWeight: 600,
            fontSize: '1.4rem',
            color: '#1a1a1a',
            letterSpacing: '-0.01em',
          }}
        >
          Game Performance
        </h2>

        <div className="mt-5" style={{ display: 'flex', flexDirection: 'column' }}>
          {games.map((g, idx) => {
            const Icon = g.Icon
            const greyed = !g.available
            const fillPct = greyed ? 0 : g.avgFocus
            return (
              <div
                key={g.id}
                style={{
                  borderTop: idx === 0 ? 'none' : '1px solid #d4c9b8',
                  padding: '1.1rem 0',
                  display: 'grid',
                  gridTemplateColumns: '180px 1fr 70px',
                  alignItems: 'center',
                  gap: '1.25rem',
                  opacity: greyed ? 0.65 : 1,
                }}
              >
                {/* left */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <Icon />
                    <span
                      style={{
                        fontFamily: '"Space Grotesk", sans-serif',
                        fontWeight: 500,
                        fontSize: '1rem',
                        color: greyed ? '#a89880' : '#1a1a1a',
                        letterSpacing: '-0.01em',
                      }}
                    >
                      {g.label}
                    </span>
                    {greyed && (
                      <span
                        style={{
                          fontFamily: '"DM Mono", monospace',
                          fontSize: '0.62rem',
                          letterSpacing: '0.16em',
                          textTransform: 'uppercase',
                          color: '#a89880',
                          backgroundColor: '#f5f0e8',
                          border: '1px solid #d4c9b8',
                          borderRadius: 999,
                          padding: '0.15rem 0.55rem',
                        }}
                      >
                        Coming Soon
                      </span>
                    )}
                  </div>
                  <span
                    style={{
                      fontFamily: '"DM Mono", monospace',
                      fontSize: '0.75rem',
                      color: '#a89880',
                      letterSpacing: '0.02em',
                    }}
                  >
                    {greyed
                      ? 'No sessions yet'
                      : `${g.sessions} session${g.sessions === 1 ? '' : 's'} played`}
                  </span>
                </div>

                {/* middle: avg focus + bar */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <span
                    style={{
                      fontFamily: '"DM Mono", monospace',
                      fontSize: '0.65rem',
                      letterSpacing: '0.18em',
                      textTransform: 'uppercase',
                      color: '#7a6f63',
                    }}
                  >
                    Avg Focus
                  </span>
                  <div
                    style={{
                      width: '100%',
                      height: 10,
                      borderRadius: 999,
                      backgroundColor: '#f5f0e8',
                      border: '1px solid #d4c9b8',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${fillPct}%`,
                        height: '100%',
                        backgroundColor: g.color,
                        transition: 'width 0.4s ease',
                      }}
                    />
                  </div>
                </div>

                {/* right */}
                <div
                  style={{
                    fontFamily: '"Space Grotesk", sans-serif',
                    fontWeight: 600,
                    fontSize: '1.6rem',
                    color: greyed ? '#a89880' : '#1a1a1a',
                    textAlign: 'right',
                    fontVariantNumeric: 'tabular-nums',
                    letterSpacing: '-0.01em',
                  }}
                >
                  {greyed ? '—' : g.avgFocus}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
