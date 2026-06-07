import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import IdleView from './analyser/IdleView.jsx'
import ActiveView from './analyser/ActiveView.jsx'
import ReportView from './analyser/ReportView.jsx'
import { saveStudySession } from '../lib/sessionsApi.js'

// Three-state machine for the analyser flow:
//   idle    -> timer setup
//   active  -> live EEG session
//   report  -> post-session summary
export default function Analyser() {
  const navigate = useNavigate()
  const [mode, setMode] = useState('idle')
  const [minutes, setMinutes] = useState(25)
  const [report, setReport] = useState(null)

  function handleBegin(selectedMinutes) {
    setMinutes(selectedMinutes)
    setReport(null)
    setMode('active')
  }

  function handleSessionComplete(builtReport) {
    setReport(builtReport)
    setMode('report')
    // Best-effort persistence — never blocks the UI. The Date object inside
    // builtReport.completedAt serializes fine over JSON; the rest is plain.
    saveStudySession({
      ...builtReport,
      completedAt:
        builtReport.completedAt instanceof Date
          ? builtReport.completedAt.toISOString()
          : builtReport.completedAt,
    }).catch(() => {})
  }

  function handleRestart() {
    setReport(null)
    setMode('idle')
  }

  function handleHome() {
    navigate('/')
  }

  if (mode === 'active') {
    return (
      <ActiveView totalMinutes={minutes} onComplete={handleSessionComplete} />
    )
  }

  if (mode === 'report' && report) {
    return (
      <ReportView
        report={report}
        onRestart={handleRestart}
        onHome={handleHome}
      />
    )
  }

  return <IdleView onBegin={handleBegin} />
}
