import { Link } from 'react-router-dom'

// `tint` prop is preserved for component-structure parity but the new theme
// is intentionally monochrome — every card looks identical.
export default function FeatureCard({
  to,
  title,
  subtitle,
  Icon,
  // eslint-disable-next-line no-unused-vars
  tint = 'lavender',
  delay = '0s',
  onClick,
}) {
  function handleClick(e) {
    if (onClick) {
      e.preventDefault()
      onClick(e)
    }
  }
  return (
    <Link
      to={to}
      onClick={handleClick}
      className="group relative block w-full max-w-xs animate-float"
      style={{ animationDelay: delay }}
    >
      <div className="card group-hover:-translate-y-1 group-hover:shadow-card-hover group-hover:border-rule-dark p-8">
        <div className="mb-6 inline-flex h-12 w-12 items-center justify-center text-ink">
          <Icon className="h-7 w-7" />
        </div>

        <h3
          className="mb-2 text-ink"
          style={{
            fontFamily: '"Space Grotesk", sans-serif',
            fontWeight: 600,
            fontSize: '1.2rem',
            letterSpacing: '-0.005em',
          }}
        >
          {title}
        </h3>

        <p
          className="text-muted"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontWeight: 400,
            fontSize: '0.85rem',
            lineHeight: 1.55,
          }}
        >
          {subtitle}
        </p>

        <div
          className="mt-7 flex items-center gap-1.5 uppercase text-faded transition-colors group-hover:text-ink"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.7rem',
            letterSpacing: '0.18em',
          }}
        >
          Enter
          <span
            aria-hidden="true"
            className="transition-transform duration-300 group-hover:translate-x-0.5"
          >
            -&gt;
          </span>
        </div>
      </div>
    </Link>
  )
}
