import { useCallback, useState, useEffect } from 'react';
import clsx from 'clsx';
import NeuroSignalPanel from './NeuroSignalPanel';

/* ═══════════════════════════════════════════════════════════════
   LeftSidebar — Subject identity, hemodynamics, detected state
   with Auto/Manual mode toggle + band sliders, system status,
   past sessions panel
   ═══════════════════════════════════════════════════════════════ */

const API_BASE = 'http://127.0.0.1:7860';

const MOOD_COLOR = {
  Relaxed: '#00ff88',
  Neutral: '#00f0ff',
  Anxious: '#ff3355',
};

const MOOD_EMOJI = {
  Relaxed: '🟢',
  Neutral: '🔵',
  Anxious: '🔴',
  Stressed: '🟠',
  Unknown: '⚪',
};

const BAND_META = [
  { key: 'gamma', label: 'Gamma', color: '#E040FB' },
  { key: 'beta',  label: 'Beta',  color: '#448AFF' },
  { key: 'alpha', label: 'Alpha', color: '#00E676' },
  { key: 'theta', label: 'Theta', color: '#FFD740' },
  { key: 'delta', label: 'Delta', color: '#FF5252' },
];

function StatusDot({ status }) {
  const color = {
    normal:   'bg-[#00ff88] shadow-[0_0_4px_#00ff88]',
    warning:  'bg-[#ffaa00] shadow-[0_0_4px_#ffaa00]',
    critical: 'bg-[#ff3355] shadow-[0_0_4px_#ff3355]',
  }[status] || 'bg-[#3a5a6a]';
  return <span className={clsx('inline-block w-[6px] h-[6px] rounded-full shrink-0', color)} />;
}

function VitalCard({ label, value, unit, color = 'text-cyan-glow' }) {
  return (
    <div className="glass-panel glow-border-hover rounded-lg p-2.5 flex flex-col items-center text-center transition-all duration-300">
      <span className="section-label" style={{ fontSize: '9px' }}>{label}</span>
      <span className={clsx('data-value text-[20px] font-bold leading-tight mt-0.5', color)}>
        {value}
      </span>
      {unit && <span className="font-mono text-[10px] text-[#2a5060] mt-0.5">{unit}</span>}
    </div>
  );
}

export default function LeftSidebar({
  subject, hemo, systemStatus, mood,
  manualMode, setManualMode, manualBands, setManualBands, eegBands,
  userId, onNewSession, sessionId, setSessionId, onOpenChat,
}) {
  const moodColor = MOOD_COLOR[mood?.current] || '#00f0ff';

  const [brainState, setBrainState] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch('http://127.0.0.1:7860/api/mood');
        const data = await res.json();
        setBrainState(data);
      } catch (err) { console.error('API offline'); }
    };
    const interval = setInterval(fetchData, 500);
    return () => clearInterval(interval);
  }, []);

  const handleSlider = useCallback((key, value) => {
    setManualBands((prev) => ({ ...prev, [key]: value }));
  }, [setManualBands]);

  // Fetch past sessions when history is toggled open
  useEffect(() => {
    if (!showHistory || !userId) return;
    fetch(`${API_BASE}/api/sessions/${userId}`)
      .then((r) => r.json())
      .then((d) => { if (d.status === 'ok') setSessions(d.sessions); })
      .catch(() => {});
  }, [showHistory, userId]);

  return (
    <aside className="w-[35%] shrink-0 border-r border-panel-border bg-[rgba(0,6,10,0.6)] overflow-y-auto flex flex-col gap-4 p-4">

      {/* ── Hemodynamics ───────────────────────────────────── */}
      <section className="stagger-item" style={{ '--i': 0 }}>
        <p className="section-label mb-2.5">
          Hemodynamics
          <span className="ml-1.5 text-[#00ff88]">(LIVE)</span>
        </p>
        <div className="grid grid-cols-1 gap-2">
          <VitalCard label="HR" value={hemo.hr} unit="bpm" color="text-[#00ff88]" />
        </div>
        <div className="hr-monitor">
          <h2> {brainState?.heart_rate || 72} BPM</h2>
        </div>
      </section>

      {/* ── Detected State ─────────────────────────────────── */}
      <section className="stagger-item" style={{ '--i': 1 }}>
        <div className="flex items-center justify-between mb-2.5">
          <p className="section-label mb-0">Detected State</p>
          {/* Auto/Manual toggle */}
          <button
            onClick={() => setManualMode((m) => !m)}
            className={clsx(
              'font-mono text-[8px] font-bold tracking-[1px] px-2 py-0.5 rounded border transition-all duration-300 press-effect',
              manualMode
                ? 'text-[#FFD740] border-[rgba(255,215,64,0.3)] bg-[rgba(255,215,64,0.08)]'
                : 'text-[#00ff88] border-[rgba(0,255,136,0.2)] bg-[rgba(0,255,136,0.06)]',
            )}
          >
            {manualMode ? 'MANUAL' : 'AUTO'}
          </button>
        </div>

        <div className="glass-panel rounded-xl p-4">
          {/* Mood display */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full animate-pulse-slow"
                style={{ background: moodColor, boxShadow: `0 0 8px ${moodColor}` }}
              />
              <span className="font-mono text-[15px] font-bold tracking-wide" style={{ color: moodColor }}>
                {mood?.current || 'Unknown'}
              </span>
            </div>
            <span className="data-value text-[13px] font-semibold" style={{ color: moodColor }}>
              {mood?.confidence ? `${(mood.confidence * 100).toFixed(0)}%` : '--'}
            </span>
          </div>

          {/* Confidence bar */}
          <div className="h-[5px] rounded-full bg-[rgba(255,255,255,0.04)] overflow-hidden mb-3">
            <div
              className="h-full rounded-full transition-all duration-[1200ms] ease-out"
              style={{ width: `${(mood?.confidence || 0) * 100}%`, background: moodColor }}
            />
          </div>

          {/* Probability breakdown */}
          {mood?.probabilities && (
            <div className="flex flex-col gap-2 mb-3">
              {['Relaxed', 'Neutral', /*'Stressed',*/ 'Anxious'].map((cls) => {
                const p = mood.probabilities[cls] || 0;
                const c = MOOD_COLOR[cls];
                return (
                  <div key={cls}>
                    <div className="flex justify-between mb-0.5">
                      <span className="font-mono text-[10px] text-[#5a8a9a]">{cls}</span>
                      <span className="data-value text-[10px] font-medium" style={{ color: c }}>
                        {(p * 100).toFixed(0)}%
                      </span>
                    </div>
                    <div className="h-[3px] rounded-full bg-[rgba(255,255,255,0.04)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-[1200ms] ease-out"
                        style={{ width: `${p * 100}%`, background: c }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Manual sliders */}
          {manualMode && (
            <div className="flex flex-col gap-3 mt-2 pt-3 border-t border-[rgba(0,240,255,0.06)]">
              <p className="font-mono text-[8px] tracking-[1.5px] text-[#3a6a7a] uppercase">
                Band Power Sliders
              </p>
              {BAND_META.map(({ key, label, color }) => (
                <div key={key} className="flex items-center gap-2">
                  <span className="font-mono text-[9px] font-bold w-[48px] shrink-0" style={{ color }}>
                    {label}
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={Math.round(manualBands[key] * 100)}
                    onChange={(e) => handleSlider(key, parseInt(e.target.value, 10) / 100)}
                    className="flex-1 h-[4px] appearance-none rounded-full cursor-pointer eeg-slider"
                    style={{
                      background: `linear-gradient(to right, ${color} ${manualBands[key] * 100}%, rgba(255,255,255,0.06) ${manualBands[key] * 100}%)`,
                      '--slider-color': color,
                    }}
                  />
                  <span className="data-value text-[9px] font-medium w-[28px] text-right" style={{ color }}>
                    {Math.round((manualMode ? manualBands[key] : eegBands[key]) * 100)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── Neuro-Signal Decomposition ──────────────────────── */}
      <NeuroSignalPanel eegBands={eegBands} />
    </aside>
  );
}
