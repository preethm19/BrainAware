import {
  bucketTimeline,
  formatDurationHuman,
  formatMMSS,
  timelineFill,
} from './utils.js'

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

function FocusTimeline({ samples, totalSeconds }) {
  const buckets = bucketTimeline(samples, totalSeconds, 30)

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
          const color = b.avg == null ? '#d4c9b8' : timelineFill(b.avg)
          return (
            <div
              key={i}
              title={
                b.avg == null
                  ? `${formatMMSS(b.start)} – ${formatMMSS(b.end)} · no data`
                  : `${formatMMSS(b.start)} – ${formatMMSS(b.end)} · avg ${Math.round(b.avg)}`
              }
              style={{
                flex: 1,
                backgroundColor: color,
                borderRight:
                  i === buckets.length - 1 ? 'none' : '1px solid rgba(255, 252, 245, 0.6)',
              }}
            />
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

      {/* Legend */}
      <div
        className="mt-4 flex flex-wrap items-center gap-4 text-faded"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.65rem',
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
        }}
      >
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: '#4a7c59' }}
          />
          Focused
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: '#c47a5a' }}
          />
          Drifting
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: '#d4c9b8' }}
          />
          Distracted
        </span>
      </div>
    </div>
  )
}

export default function ReportView({ report, onRestart, onHome }) {
  const {
    samples,
    selectedSeconds,
    actualElapsedSeconds,
    focusedSeconds,
    averageScore,
    peakScore,
    peakTime,
    distractedRuns,
    completedAt,
  } = report

  const dateStr = completedAt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  const timeStr = completedAt.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })

  const elapsed = actualElapsedSeconds || 0
  const baselineLabel =
    averageScore >= 70
      ? 'well above baseline'
      : averageScore >= 50
      ? 'above baseline'
      : averageScore >= 30
      ? 'near baseline'
      : 'below baseline'

  const distractedLabel =
    distractedRuns === 1 ? '1 time' : `${distractedRuns} times`

  return (
    <section className="mx-auto w-[min(900px,94%)] animate-fade-in-up">
      {/* Header */}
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
            style={{ backgroundColor: '#4a7c59' }}
          />
          report
        </span>
      </div>

      <h1
        className="mt-3 text-center text-ink"
        style={{
          fontFamily: '"Space Grotesk", sans-serif',
          fontWeight: 600,
          fontSize: 'clamp(2rem, 4.5vw, 2.8rem)',
          lineHeight: 1.1,
          letterSpacing: '-0.02em',
        }}
      >
        Session Complete
      </h1>
      <p
        className="mt-2 text-center text-muted"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.85rem',
          letterSpacing: '0.04em',
        }}
      >
        {dateStr} &middot; {timeStr} &middot; {formatDurationHuman(elapsed)}
      </p>

      {/* 2x2 metric grid */}
      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="stagger-item" style={{ '--i': 0 }}>
          <MetricCard
            label="Focused Time"
            accent="#4a7c59"
            value={formatDurationHuman(focusedSeconds)}
            sub={`out of ${formatMMSS(elapsed)} total`}
          />
        </div>
        <div className="stagger-item" style={{ '--i': 1 }}>
          <MetricCard
            label="Average Attention"
            value={`${averageScore} / 100`}
            sub={baselineLabel}
          />
        </div>
        <div className="stagger-item" style={{ '--i': 2 }}>
          <MetricCard
            label="Peak Focus"
            value={String(peakScore || 0)}
            sub={
              (peakScore || 0) > 0
                ? `reached at ${formatMMSS(peakTime || 0)}`
                : 'no peak recorded'
            }
          />
        </div>
        <div className="stagger-item" style={{ '--i': 3 }}>
          <MetricCard
            label="Distracted Periods"
            value={distractedLabel}
            sub="focus dropped below 40"
          />
        </div>
      </div>

      {/* Timeline */}
      <FocusTimeline samples={samples} totalSeconds={elapsed} />

      {/* Bottom buttons */}
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onHome}
          className="press-effect border bg-cream px-5 py-2.5 transition-colors duration-200 hover:border-rule-dark"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.75rem',
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            borderColor: '#d4c9b8',
            color: '#1a1a1a',
          }}
        >
          Back to Home
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="press-effect px-6 py-2.5 transition-colors duration-200"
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
          Start New Session
        </button>
      </div>

      {/* Footnote: total selected */}
      <p
        className="mt-4 text-center text-faded"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.7rem',
          letterSpacing: '0.06em',
        }}
      >
        planned for {formatMMSS(selectedSeconds)} &middot; ran for {formatMMSS(elapsed)}
      </p>
    </section>
  )
}
