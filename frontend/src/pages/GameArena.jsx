import { useNavigate } from 'react-router-dom'
import {
  RunnerCardIcon,
  CrosshairCardIcon,
  MountainCardIcon,
} from './game-arena/icons.jsx'

function GameCard({ icon, title, subtitle, tag, tagColor, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="card group flex flex-col items-start p-8 text-left transition-all duration-300"
      style={{
        opacity: disabled ? 0.5 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
      }}
    >
      <div
        className="mb-4 transition-colors duration-300"
        style={{
          width: 56,
          height: 56,
          color: '#7a6f63',
        }}
      >
        {icon}
      </div>

      <div
        className="mb-2 inline-flex items-center gap-2 rounded-full border px-3 py-1"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.65rem',
          letterSpacing: '0.18em',
          textTransform: 'uppercase',
          borderColor: tagColor,
          color: tagColor,
          backgroundColor: 'transparent',
        }}
      >
        <span
          className="inline-block h-1 w-1 rounded-full"
          style={{ backgroundColor: tagColor }}
        />
        {tag}
      </div>

      <h3
        className="mt-2 text-ink"
        style={{
          fontFamily: '"Space Grotesk", sans-serif',
          fontWeight: 600,
          fontSize: '1.5rem',
          letterSpacing: '-0.01em',
        }}
      >
        {title}
      </h3>
      <p
        className="mt-2 text-muted"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.85rem',
          lineHeight: 1.6,
          letterSpacing: '0.02em',
        }}
      >
        {subtitle}
      </p>
    </button>
  )
}

export default function GameArena() {
  const navigate = useNavigate()

  return (
    <section className="mx-auto flex w-[min(1200px,94%)] flex-col items-center text-center">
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
          fontSize: 'clamp(2.5rem, 5vw, 3.5rem)',
          lineHeight: 1.1,
          letterSpacing: '-0.02em',
        }}
      >
        Game Arena
      </h1>
      <p
        className="mt-3 text-muted"
        style={{
          fontFamily: '"DM Mono", monospace',
          fontSize: '0.9rem',
          letterSpacing: '0.04em',
        }}
      >
        Train your focus. Challenge your mind.
      </p>

      <div className="mt-12 grid w-full grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        <div className="stagger-item" style={{ '--i': 0 }}>
          <GameCard
            icon={<RunnerCardIcon className="h-full w-full" />}
            title="The Racer"
            subtitle="Stay focused or get caught."
            tag="Focus Training"
            tagColor="#4a7c59"
            onClick={() => navigate('/game-arena/racer')}
          />
        </div>
        <div className="stagger-item" style={{ '--i': 1 }}>
          <GameCard
            icon={<CrosshairCardIcon className="h-full w-full" />}
            title="Sniper Focus"
            subtitle="Concentrate to lock your shot."
            tag="Precision Training"
            tagColor="#c47a5a"
            onClick={() => navigate('/game-arena/sniper')}
          />
        </div>
        <div className="stagger-item" style={{ '--i': 2 }}>
          <GameCard
            icon={<MountainCardIcon className="h-full w-full" />}
            title="Summit Climb"
            subtitle="Hold focus to reach the peak."
            tag="Endurance"
            tagColor="#4a7c59"
            onClick={() => navigate('/game-arena/climb')}
          />
        </div>
      </div>
    </section>
  )
}
