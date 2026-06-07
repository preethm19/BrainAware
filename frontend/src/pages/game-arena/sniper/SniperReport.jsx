import {
  averageScore,
  bucketTimeline,
  formatMMSS,
  timelineFill,
  SNIPER_TOTAL_SHOTS,
} from '../utils.js'

function MetricCard({ label, value, sub, accent }) {
  return (
    <div className="card p-6">
      <div className="flex items-center gap-2">
        {accent && (
          <span
            aria-hidden="true"
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: accent }}
          />
        )}
        <div
          className="uppercase text-muted"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.7rem',
            letterSpacing: '0.18em',
          }}
        >
          {label}
        </div>
      </div>
      <div
        className="mt-3 text-ink tabular-nums"
        style={{
          fontFamily: '"Space Grotesk", sans-serif',
          fontWeight: 600,
          fontSize: '1.9rem',
          lineHeight: 1.1,
          letterSpacing: '-0.01em',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}
      </div>
      <div
        className="mt-1 text-muted"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.75rem',
          letterSpacing: '0.02em',
        }}
      >
        {sub}
      </div>
    </div>
  )
}

function FocusTimeline({ samples }) {
  const totalSeconds = samples.length > 0 ? samples[samples.length - 1].timestamp : 0
  const buckets = bucketTimeline(samples, totalSeconds, 5)
  return (
    <div className="card mt-6 p-6">
      <div
        className="uppercase text-muted"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.7rem',
          letterSpacing: '0.18em',
        }}
      >
        Focus Timeline
      </div>
      <div
        className="mt-4 flex w-full overflow-hidden"
        style={{
          height: 14,
          borderRadius: 999,
          border: '1px solid #d4c9b8',
          backgroundColor: '#f5f0e8',
        }}
      >
        {buckets.map((b, i) => {
          const label = b.avg == null ? '—' : String(Math.round(b.avg))
          const labelColor =
            b.avg == null
              ? '#7a6f63'
              : b.avg < 40
              ? '#fffcf5'
              : '#1a1a1a'
          return (
            <div
              key={i}
              title={
                b.avg == null
                  ? `${formatMMSS(b.start)}–${formatMMSS(b.end)} · no data`
                  : `${formatMMSS(b.start)}–${formatMMSS(b.end)} · avg ${Math.round(b.avg)}`
              }
              style={{
                flex: 1,
                backgroundColor: timelineFill(b.avg),
                borderRight:
                  i === buckets.length - 1
                    ? 'none'
                    : '1px solid rgba(255, 252, 245, 0.6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: '"DM Mono", monospace',
                fontSize: '0.55rem',
                lineHeight: 1,
                color: labelColor,
              }}
            >
              {label}
            </div>
          )
        })}
      </div>
      <div
        className="mt-2 flex items-center justify-between text-faded"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.7rem',
          letterSpacing: '0.06em',
        }}
      >
        <span>0:00</span>
        <span>{formatMMSS(totalSeconds)}</span>
      </div>
    </div>
  )
}

export default function SniperReport({ report, onPlayAgain, onBack }) {
  const { samples, totalScore, onTarget, bullseyes, bestShot, completedAt } = report

  const avg = averageScore(samples)
  const dateStr = completedAt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
     const timeStr = completedAt.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })

  const scoreLabel =
    totalScore >= 80
      ? 'expert marksman'
      : totalScore >= 60
      ? 'skilled shooter'
      : totalScore >= 40
      ? 'steady aim'
      : 'needs practice'

  return (
    <section className="mx-auto w-[min(900px,94%)]">
      <div className="mb-2 text-center">
        <span
          className="inline-flex items-center gap-2 border border-rule px-3 py-1 uppercase text-muted"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.7rem',
            letterSpacing: '0.22em',
          }}
        >
          <span
            className="inline-block h-1 w-1 rounded-full"
            style={{ backgroundColor: totalScore >= 60 ? '#4a7c59' : '#c47a5a' }}
          />
          sniper report
        </span>
      </div>
      <h1
        className="mt-3 text-center text-ink"
        style={{
          fontFamily: '"Space Grotesk", sans-serif',
          fontWeight: 600,
          fontSize: 'clamp(2rem, 4vw, 2.6rem)',
          letterSpacing: '-0.02em',
        }}
      >
        Mission Complete
      </h1>
      <p
        className="mt-2 text-center text-muted"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.85rem',
          letterSpacing: '0.04em',
        }}
      >
        {dateStr} · {timeStr} · {SNIPER_TOTAL_SHOTS} shots
      </p>

      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total Score"
          accent={totalScore >= 60 ? '#4a7c59' : '#c47a5a'}
          value={`${totalScore} / 100`}
          sub={scoreLabel}
        />
        <MetricCard
          label="Shots on Target"
          value={`${onTarget} / ${SNIPER_TOTAL_SHOTS}`}
          sub={
            onTarget === SNIPER_TOTAL_SHOTS
              ? 'perfect accuracy'
              : onTarget >= 7
              ? 'strong precision'
              : 'mixed results'
          }
        />
        <MetricCard
          label="Bullseyes"
          value={String(bullseyes)}
          sub={
            bullseyes >= 5
              ? 'exceptional focus'
              : bullseyes >= 2
              ? 'solid hits'
              : bullseyes === 1
              ? '1 center shot'
              : 'none landed'
          }
        />
        <MetricCard
          label="Best Shot"
          value={bestShot.score > 0 ? `#${bestShot.shotNum}` : '—'}
          sub={
            bestShot.score > 0
              ? `scored ${bestShot.score} points`
              : 'no scoring shots'
          }
        />
      </div>

      <FocusTimeline samples={samples} />

      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onBack}
          className="border bg-cream px-5 py-2.5 transition-colors duration-200 hover:border-rule-dark"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.75rem',
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            borderColor: '#d4c9b8',
            color: '#1a1a1a',
          }}
        >
          <span aria-hidden="true">&larr;</span> Back to Games
        </button>
        <button
          type="button"
          onClick={onPlayAgain}
          className="px-6 py-2.5 transition-colors duration-200"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.75rem',
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            backgroundColor: '#1a1a1a',
            color: '#ffffff',
            border: '1px solid #1a1a1a',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#2c2c2c'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#1a1a1a'
          }}
        >
          Play Again
        </button>
      </div>
    </section>
  )
}
