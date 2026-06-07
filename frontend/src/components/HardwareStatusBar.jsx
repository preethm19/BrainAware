import { useHardware } from '../context/HardwareContext.jsx'

export default function HardwareStatusBar() {
  const { hardwareConnected, usingSimulation, backendOnline } = useHardware()

  // Priority: live hardware > simulated replay > offline.
  let dotColorClass = 'bg-rose-500'
  let dotPulse = false
  let labelInk = backendOnline ? 'Simulated EEG' : 'Offline'
  let labelPrefix = 'Hardware: '

  if (hardwareConnected) {
    dotColorClass = 'bg-sage'
    dotPulse = true
    labelInk = 'Connected'
  } else if (usingSimulation) {
    dotColorClass = 'bg-amber-500'
    dotPulse = true
    labelPrefix = ''
    labelInk = 'Simulated Data (processed_data)'
  } else if (!backendOnline) {
    labelPrefix = ''
    labelInk = 'Backend Offline — local fallback'
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-30">
      <div
        className="surface-sunk mx-auto flex w-full items-center justify-between border-t border-rule px-6 py-2.5 text-muted"
        style={{ fontFamily: '"DM Mono", monospace', fontSize: '0.8rem' }}
      >
        <div className="flex items-center gap-2.5">
          <span className="relative inline-flex h-2 w-2">
            {dotPulse && (
              <span className="absolute inline-flex h-full w-full animate-pulse-soft rounded-full bg-sage/70" />
            )}
            <span className={`relative inline-flex h-2 w-2 rounded-full ${dotColorClass}`} />
          </span>
          <span>
            {labelPrefix}
            <span className="text-ink">{labelInk}</span>
          </span>
        </div>

        <div className="uppercase tracking-[0.12em] text-muted">
          BioAmp EXG Pill
        </div>
      </div>
    </div>
  )
}
