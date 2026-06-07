import { useNavigate } from 'react-router-dom'
import FeatureCard from '../components/FeatureCard.jsx'
import { WaveIcon, ControllerIcon, ChatBubbleIcon } from '../components/icons.jsx'

export default function Home() {
  const navigate = useNavigate()

  function handleCardClick(route) {
    navigate(route)
  }

  return (
    <section className="mx-auto flex w-[min(1200px,94%)] flex-col items-center">
      <div className="mt-6 flex flex-col items-center text-center animate-fade-in-up">
        <span
          className="mb-5 inline-flex items-center gap-2 border border-rule px-3 py-1 uppercase text-muted"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.7rem',
            letterSpacing: '0.22em',
          }}
        >
          <span className="inline-block h-1 w-1 rounded-full bg-sage" />
          a calm space for your mind
        </span>

        <h1
          className="text-ink"
          style={{
            fontFamily: '"Space Grotesk", sans-serif',
            fontWeight: 500,
            fontSize: 'clamp(2.4rem, 5vw, 3.6rem)',
            lineHeight: 1.05,
            letterSpacing: '-0.02em',
          }}
        >
          Welcome to <span style={{ fontWeight: 600 }}>Anchora</span>
        </h1>

        <p
          className="mt-4 max-w-xl italic text-muted"
          style={{
            fontFamily: '"DM Mono", monospace',
            fontWeight: 300,
            fontSize: '1rem',
            letterSpacing: '0.05em',
          }}
        >
          Train your mind. Find your calm.
        </p>
      </div>

      <div className="mt-16 grid w-full grid-cols-1 place-items-center gap-8 sm:grid-cols-2 lg:grid-cols-3">
        <div className="stagger-item" style={{ '--i': 0 }}>
          <FeatureCard
            to="/analyser"
            title="Analyser"
            subtitle="Study with your brain. Get insights."
            Icon={WaveIcon}
            tint="lavender"
            delay="0s"
            onClick={() => handleCardClick('/analyser')}
          />
        </div>
        <div className="stagger-item" style={{ '--i': 1 }}>
          <FeatureCard
            to="/game-arena"
            title="Game Arena"
            subtitle="Train focus through play."
            Icon={ControllerIcon}
            tint="sage"
            delay="0s"
            onClick={() => handleCardClick('/game-arena')}
          />
        </div>
        <div className="stagger-item" style={{ '--i': 2 }}>
          <FeatureCard
            to="/chatbot"
            title="AI Companion"
            subtitle="Talk. Breathe. Reflect."
            Icon={ChatBubbleIcon}
            tint="cream"
            delay="0s"
            onClick={() => handleCardClick('/chatbot')}
          />
        </div>
      </div>

    </section>
  )
}
