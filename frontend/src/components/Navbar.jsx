import { Link } from 'react-router-dom'

function BrainWaveIcon({ className = '' }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M11 8.5c-3 0-5 2.2-5 4.8 0 1.4.6 2.6 1.5 3.4-.6.7-1 1.7-1 2.7 0 2.5 2 4.4 4.6 4.4.9 0 1.7-.2 2.4-.6.4 1.4 1.7 2.4 3.3 2.4 1.9 0 3.4-1.4 3.4-3.2v-.2c.5.2 1 .3 1.5.3 2.5 0 4.5-1.9 4.5-4.4 0-1.1-.4-2.1-1.1-2.9.7-.8 1.1-1.8 1.1-2.9 0-2.6-2.1-4.7-4.7-4.7-1 0-2 .3-2.7.9-.5-1.3-1.8-2.2-3.4-2.2-1.7 0-3.1 1-3.5 2.5-.6-.2-1.2-.3-1.9-.3z"
        stroke="#1a1a1a"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M7 18c1.2 0 1.2-2 2.4-2s1.2 2 2.4 2 1.2-2 2.4-2 1.2 2 2.4 2"
        stroke="#1a1a1a"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function Navbar() {
  return (
    <header className="surface-flat fixed inset-x-0 top-0 z-30 border-b border-rule">
      <div className="mx-auto flex w-[min(1200px,94%)] items-center justify-between py-4">
        <Link
          to="/"
          className="group flex items-center gap-2.5 transition-opacity hover:opacity-80"
        >
          <BrainWaveIcon className="h-7 w-7" />
          <span
            className="text-ink"
            style={{
              fontFamily: '"Space Grotesk", sans-serif',
              fontWeight: 600,
              fontSize: '1.4rem',
              letterSpacing: '-0.01em',
            }}
          >
            Anchora
          </span>
        </Link>

        <div className="flex items-center gap-5">
          <Link
            to="/reports"
            className="hover:underline"
            style={{
              fontFamily: '"DM Mono", monospace',
              fontSize: '0.85rem',
              color: '#7a6f63',
              letterSpacing: '0.02em',
              textUnderlineOffset: '4px',
            }}
          >
            Reports
          </Link>
          <button
            type="button"
            aria-label="Profile"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-rule bg-cream-light text-[0.8rem] text-ink transition-colors duration-300 hover:border-rule-dark"
            style={{ fontFamily: '"DM Mono", monospace' }}
          >
            YK
          </button>
        </div>
      </div>
    </header>
  )
}
