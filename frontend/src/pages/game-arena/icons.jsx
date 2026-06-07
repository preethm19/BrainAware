// Small monochrome line-art SVGs used across the Game Arena.

export function RunnerCardIcon({ className = '' }) {
  // Minimal stylized running figure for the home card.
  return (
    <svg
      viewBox="-30 -45 60 90"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="0" cy="-30" r="6" />
      <path d="M0 -24 L0 0" />
      <path d="M0 -15 L-9 -8" />
      <path d="M0 -15 L9 -10" />
      <path d="M0 0 L-7 14" />
      <path d="M0 0 L7 14" />
    </svg>
  )
}

export function CrosshairCardIcon({ className = '' }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="14" />
      <circle cx="24" cy="24" r="3" />
      <path d="M24 4 L24 14" />
      <path d="M24 34 L24 44" />
      <path d="M4 24 L14 24" />
      <path d="M34 24 L44 24" />
    </svg>
  )
}

export function MountainCardIcon({ className = '' }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 38 L18 16 L26 28 L34 18 L44 38 Z" />
      <path d="M16 18 L20 24" />
      <path d="M32 20 L36 26" />
    </svg>
  )
}

// Animated runner — articulated geometric silhouette with scarf trail.
export function GameRunner({ size = 96 }) {
  return (
    <svg
      className="game-runner"
      width={size}
      height={size * 1.5}
      viewBox="-36 -55 72 100"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      aria-hidden="true"
    >
      {/* Trailing scarf — motion accent behind the head */}
      <path
        className="game-runner__scarf"
        d="M-4 -29 Q-14 -24 -20 -18 Q-26 -12 -22 -8"
        stroke="#a89880"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* Head — filled circle */}
      <circle cx="0" cy="-32" r="6.5" fill="#1a1a1a" />
      {/* Neck gap (implied joint) */}
      {/* Body — two segments with gap at waist */}
      <path d="M0 -25.5 L0 -10" stroke="#1a1a1a" strokeWidth="4" strokeLinecap="round" />
      <path d="M0 -8 L0 4" stroke="#1a1a1a" strokeWidth="3.5" strokeLinecap="round" />
      {/* Arms — gap at elbow implied by the break */}
      <path className="game-runner__arm-back" d="M0 -20 L-8 -11" stroke="#1a1a1a" strokeWidth="3.5" strokeLinecap="round" />
      <path className="game-runner__arm-back-lower" d="M-8 -11 L-13 -4" stroke="#1a1a1a" strokeWidth="3" strokeLinecap="round" />
      <path className="game-runner__arm-front" d="M0 -20 L9 -12" stroke="#1a1a1a" strokeWidth="3.5" strokeLinecap="round" />
      <path className="game-runner__arm-front-lower" d="M9 -12 L14 -5" stroke="#1a1a1a" strokeWidth="3" strokeLinecap="round" />
      {/* Legs — gap at knee implied by the break */}
      <path className="game-runner__leg-back" d="M0 4 L-6 18" stroke="#1a1a1a" strokeWidth="4" strokeLinecap="round" />
      <path className="game-runner__leg-back-lower" d="M-6 18 L-8 30" stroke="#1a1a1a" strokeWidth="3.5" strokeLinecap="round" />
      <path className="game-runner__leg-front" d="M0 4 L7 18" stroke="#1a1a1a" strokeWidth="4" strokeLinecap="round" />
      <path className="game-runner__leg-front-lower" d="M7 18 L9 30" stroke="#1a1a1a" strokeWidth="3.5" strokeLinecap="round" />
      {/* Speed streak */}
      <line x1="-28" y1="-2" x2="-20" y2="-2" stroke="#c8bfb0" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
      <line x1="-26" y1="3" x2="-19" y2="3" stroke="#c8bfb0" strokeWidth="1" strokeLinecap="round" opacity="0.35" />
    </svg>
  )
}

// Catcher: floating geometric shards with a pulsing crimson core.
export function GameCatcher({ size = 96 }) {
  return (
    <svg
      width={size}
      height={size * 1.5}
      viewBox="-36 -55 72 100"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Glitch shadow trail — dissolving square particles behind it */}
      <rect x="-30" y="-8" width="6" height="6" fill="#1a1a1a" opacity="0.18" rx="1" />
      <rect x="-24" y="2" width="4" height="4" fill="#1a1a1a" opacity="0.12" rx="1" />
      <rect x="-20" y="-14" width="3" height="3" fill="#1a1a1a" opacity="0.08" rx="1" />
      {/* Main shard — centre diamond */}
      <polygon
        className="game-catcher__shard-main"
        points="0,-40 16,-10 0,18 -16,-10"
        fill="#1a1a1a"
      />
      {/* Floating side shards — shift slightly via animation */}
      <polygon
        className="game-catcher__shard-left"
        points="-14,-28 -4,-12 -16,2 -24,-14"
        fill="#2a2a2a"
      />
      <polygon
        className="game-catcher__shard-right"
        points="14,-28 24,-14 16,2 4,-12"
        fill="#2a2a2a"
      />
      {/* Lower accent shard */}
      <polygon
        className="game-catcher__shard-low"
        points="0,14 10,24 0,34 -10,24"
        fill="#333"
        opacity="0.8"
      />
      {/* Pulsing crimson core / eye slit */}
      <rect
        className="game-catcher__eye"
        x="-10" y="-6" width="20" height="4" rx="2"
        fill="#b33a2a"
      />
      {/* Eye highlight */}
      <rect x="-5" y="-5.5" width="4" height="2" rx="1" fill="#e05a40" opacity="0.6" />
    </svg>
  )
}

// Concentric target rings used by the Sniper game. Renders inside an
// absolute-positioned wrapper that controls its location on the canvas.
export function GameTarget({ size = 120 }) {
  // Ring radii must match the hit-detection thresholds in SniperGame.
  // Scoring (px from center): <=12 bullseye, <=24 8, <=36 6, <=48 4, <=60 2.
  return (
    <svg
      width={size}
      height={size}
      viewBox="-60 -60 120 120"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="0" cy="0" r="60" fill="#faf7f2" stroke="#a89880" strokeWidth="1.5" />
      <circle cx="0" cy="0" r="48" fill="#ede8e0" stroke="#a89880" strokeWidth="1" />
      <circle cx="0" cy="0" r="36" fill="#e0d5c0" stroke="#7a6f63" strokeWidth="1" />
      <circle cx="0" cy="0" r="24" fill="#7a6f63" stroke="#1a1a1a" strokeWidth="1" />
      <circle cx="0" cy="0" r="12" fill="#1a1a1a" />
      <circle cx="0" cy="0" r="2.5" fill="#c47a5a" />
    </svg>
  )
}
