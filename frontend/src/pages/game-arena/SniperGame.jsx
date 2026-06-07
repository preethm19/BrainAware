import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useFocusScore from '../../hooks/useFocusScore.js'
import { useHardware } from '../../context/HardwareContext.jsx'
import FocusDebugSlider from '../../components/FocusDebugSlider.jsx'
import DynamicDotGrid from './DynamicDotGrid.jsx'
import GameTopBar, { FocusBadge, ShotsPill } from './GameTopBar.jsx'
import SniperIdle from './sniper/SniperIdle.jsx'
import SniperActive from './sniper/SniperActive.jsx'
import SniperReport from './sniper/SniperReport.jsx'
import { SNIPER_TOTAL_SHOTS } from './utils.js'
import { saveGameRun } from '../../lib/sessionsApi.js'
import './animations.css'

export default function SniperGame() {
  const navigate = useNavigate()
  const [mode, setMode] = useState('idle')
  const [report, setReport] = useState(null)
  const [shotsTaken, setShotsTaken] = useState(0)
  const [manualFocus, setManualFocus] = useState(null)
  const { usingSimulation, hardwareConnected } = useHardware()
  const showDebugSlider = usingSimulation || !hardwareConnected

  const focusScore = useFocusScore(mode === 'active')
  const effectiveFocus = (showDebugSlider && manualFocus !== null)
    ? manualFocus : focusScore
  const displayScore = mode === 'idle' ? 60 : (effectiveFocus ?? 60)

  function handleStart() {
    setReport(null)
    setManualFocus(null)
    setShotsTaken(0)
    setMode('active')
  }

  function handleComplete(builtReport) {
    setReport(builtReport)
    setMode('report')
    saveGameRun('sniper', {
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
        title="Sniper Focus"
        right={
          mode === 'active' ? (
            <>
              <ShotsPill
                shotsTaken={shotsTaken}
                totalShots={SNIPER_TOTAL_SHOTS}
              />
              <FocusBadge score={effectiveFocus} />
            </>
          ) : null
        }
      />

      {mode === 'idle' && (
        <SniperIdle onStart={handleStart} onBack={handleBackToGames} />
      )}

      {mode === 'active' && (
        <SniperActive
          focusScore={effectiveFocus}
          onShotsChange={setShotsTaken}
          onComplete={handleComplete}
        />
      )}

      <FocusDebugSlider
        focusScore={effectiveFocus}
        onFocusChange={setManualFocus}
        isVisible={showDebugSlider && mode === 'active'}
      />

      {mode === 'report' && report && (
        <SniperReport
          report={report}
          onPlayAgain={handleStart}
          onBack={handleBackToGames}
        />
      )}
    </>
  )
}
