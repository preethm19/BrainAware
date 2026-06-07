import { useState } from 'react'

/**
 * Floating sidebar panel with a vertical focus slider.
 * Only shown during active game state when hardware is not connected.
 */
export default function FocusDebugSlider({ focusScore, onFocusChange, isVisible }) {
  const [expanded, setExpanded] = useState(true)

  if (!isVisible) return null

  const scoreColor =
    focusScore > 65 ? '#4a7c59' : focusScore >= 35 ? '#c47a5a' : '#8b2a2a'

  return (
    <div
      style={{
        position: 'fixed',
        right: 0,
        top: '50%',
        transform: 'translateY(-50%)',
        zIndex: 100,
        display: 'flex',
        alignItems: 'stretch',
        transition: 'width 200ms ease',
      }}
    >
      {/* Toggle tab */}
      <button
        onClick={() => setExpanded((v) => !v)}
        style={{
          width: '24px',
          backgroundColor: 'rgba(245,240,232,0.95)',
          border: '1.5px solid #d4c9b8',
          borderRight: 'none',
          borderRadius: '12px 0 0 12px',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 0,
        }}
      >
        <span
          style={{
            writingMode: 'vertical-rl',
            transform: 'rotate(180deg)',
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.65rem',
            color: '#7a6f63',
            letterSpacing: '0.08em',
            userSelect: 'none',
          }}
        >
          FOCUS
        </span>
      </button>

      {/* Panel body */}
      <div
        style={{
          width: expanded ? '136px' : '0px',
          overflow: 'hidden',
          backgroundColor: 'rgba(245,240,232,0.95)',
          border: expanded ? '1.5px solid #d4c9b8' : 'none',
          borderRight: 'none',
          borderLeft: 'none',
          transition: 'width 200ms ease',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '12px',
          padding: expanded ? '16px 12px' : '0',
        }}
      >
        {/* Title */}
        <span
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.7rem',
            color: '#7a6f63',
          }}
        >
          Focus
        </span>

        {/* SIM MODE pill */}
        <span
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.6rem',
            color: '#c47a5a',
            backgroundColor: 'rgba(196,122,90,0.12)',
            padding: '2px 8px',
            borderRadius: '999px',
            border: '1px solid rgba(196,122,90,0.3)',
            whiteSpace: 'nowrap',
          }}
        >
          SIM MODE
        </span>

        {/* Score display */}
        <span
          style={{
            fontFamily: '"Space Grotesk", sans-serif',
            fontWeight: 600,
            fontSize: '1.3rem',
            color: scoreColor,
            lineHeight: 1,
          }}
        >
          {Math.round(focusScore)}
        </span>

        {/* 100 label */}
        <span
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.65rem',
            color: '#a89880',
          }}
        >
          100
        </span>

        {/* Vertical slider */}
        <input
          type="range"
          className="focus-slider"
          min={0}
          max={100}
          step={1}
          value={focusScore}
          onChange={(e) => onFocusChange(Number(e.target.value))}
          style={{
            writingMode: 'vertical-lr',
            direction: 'rtl',
            appearance: 'none',
            WebkitAppearance: 'none',
            width: '6px',
            height: '160px',
            background:
              'linear-gradient(to top, #8b2a2a 0%, #c47a5a 40%, #4a7c59 70%, #4a7c59 100%)',
            borderRadius: '3px',
            cursor: 'pointer',
            outline: 'none',
          }}
        />

        {/* 0 label */}
        <span
          style={{
            fontFamily: '"DM Mono", monospace',
            fontSize: '0.65rem',
            color: '#a89880',
          }}
        >
          0
        </span>

        {/* Quick-set buttons */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            alignItems: 'center',
          }}
        >
          <button
            onClick={() => onFocusChange(85)}
            style={{
              fontFamily: '"DM Mono", monospace',
              fontSize: '0.7rem',
              padding: '2px 8px',
              border: '1px solid #4a7c59',
              borderRadius: '999px',
              backgroundColor: 'rgba(74,124,89,0.1)',
              color: '#4a7c59',
              cursor: 'pointer',
            }}
          >
            High
          </button>
          <button
            onClick={() => onFocusChange(60)}
            style={{
              fontFamily: '"DM Mono", monospace',
              fontSize: '0.7rem',
              padding: '2px 8px',
              border: '1px solid #c47a5a',
              borderRadius: '999px',
              backgroundColor: 'rgba(196,122,90,0.1)',
              color: '#c47a5a',
              cursor: 'pointer',
            }}
          >
            Mid
          </button>
          <button
            onClick={() => onFocusChange(20)}
            style={{
              fontFamily: '"DM Mono", monospace',
              fontSize: '0.7rem',
              padding: '2px 8px',
              border: '1px solid #8b2a2a',
              borderRadius: '999px',
              backgroundColor: 'rgba(139,42,42,0.1)',
              color: '#8b2a2a',
              cursor: 'pointer',
            }}
          >
            Low
          </button>
        </div>
      </div>
    </div>
  )
}
