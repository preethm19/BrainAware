import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useFocusScore from '../../hooks/useFocusScore.js'
import { useHardware } from '../../context/HardwareContext.jsx'
import FocusDebugSlider from '../../components/FocusDebugSlider.jsx'
import DynamicDotGrid from './DynamicDotGrid.jsx'
import GameTopBar, { CountdownPill, FocusBadge } from './GameTopBar.jsx'
import RacerIdle from './racer/RacerIdle.jsx'
import RacerActive from './racer/RacerActive.jsx'
import RacerReport from './racer/RacerReport.jsx'
import { RACER_SECONDS } from './utils.js'
import { saveGameRun } from '../../lib/sessionsApi.js'
import './animations.css'

export default function RacerGame() {
  const navigate = useNavigate()
  const [mode, setMode] = useState('idle')
  const [report, setReport] = useState(null)
  const [manualFocus, setManualFocus] = useState(null)
  const { usingSimulation, hardwareConnected } = useHardware()
  const showDebugSlider = usingSimulation || !hardwareConnected

  // Focus hook only ticks while the game is active. The dot grid
  // continues to use whatever was last reported until ACTIVE starts.
  const focusScore = useFocusScore(mode === 'active')
  const effectiveFocus = (showDebugSlider && manualFocus !== null)
    ? manualFocus : focusScore
  const displayScore = mode === 'idle' ? 60 : (effectiveFocus ?? 60)

  const [secondsRemaining, setSecondsRemaining] = useState(RACER_SECONDS)

  function handleStart() {
    setReport(null)
    setManualFocus(null)
    setSecondsRemaining(RACER_SECONDS)
    setMode('active')
  }

  function handleComplete(builtReport) {
    setReport(builtReport)
    setMode('report')
    saveGameRun('racer', {
      ...builtReport,
      completedAt: new Date().toISOString(),
    }).catch(() => {})
  }

  function handleBackToGames() {
    navigate('/game-arena')
  }

  return (
    <>
      <DynamicDotGrid focusScore={displayScore} />

      <GameTopBar
        title="The Racer"
        right={
          mode === 'active' ? (
            <>
              <CountdownPill secondsRemaining={secondsRemaining} />
              <FocusBadge score={effectiveFocus} />
            </>
          ) : null
        }
      />

      {mode === 'idle' && (
        <RacerIdle onStart={handleStart} onBack={handleBackToGames} />
      )}

      {mode === 'active' && (
        <RacerActive
          focusScore={effectiveFocus}
          onTick={setSecondsRemaining}
          onComplete={handleComplete}
        />
      )}

      <FocusDebugSlider
        focusScore={effectiveFocus}
        onFocusChange={setManualFocus}
        isVisible={showDebugSlider && mode === 'active'}
      />

      {mode === 'report' && report && (
        <RacerReport
          report={report}
          onPlayAgain={handleStart}
          onBack={handleBackToGames}
        />
      )}
    </>
  )
}
