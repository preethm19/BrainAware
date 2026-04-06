import { useRef, useEffect, useCallback } from 'react';
import clsx from 'clsx';

/* ═══════════════════════════════════════════════════════════════
   EEGWaveforms — Full-screen overlay with 5 live EEG channels
   ═══════════════════════════════════════════════════════════════
   Opens as a glassmorphic overlay. Each band renders a canvas
   waveform that scrolls continuously at ~60fps with realistic
   sharp spikes, noise, and amplitude driven by eegBands.
*/

const BANDS = [
  { key: 'gamma', label: 'Gamma', range: '> 25 Hz',  tag: 'Awareness', freq: 35,  color: '#E040FB' },
  { key: 'beta',  label: 'Beta',  range: '13-25 Hz', tag: 'Alertness', freq: 20,  color: '#448AFF' },
  { key: 'alpha', label: 'Alpha', range: '8-12 Hz',  tag: 'Relaxed',   freq: 10,  color: '#00E676' },
  { key: 'theta', label: 'Theta', range: '4-7 Hz',   tag: 'Tired',     freq: 5.5, color: '#FFD740' },
  { key: 'delta', label: 'Delta', range: '1-3 Hz',   tag: 'Deep Rest', freq: 2,   color: '#FF5252' },
];

const DPR = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;

/* ── Single channel waveform (canvas, ~60 fps) ─────────────── */

function WaveChannel({ band, amplitude }) {
  const canvasRef = useRef(null);
  const ampRef = useRef(amplitude);
  const smoothAmpRef = useRef(amplitude);
  const frameRef = useRef(0);
  const phaseRef = useRef(Math.random() * Math.PI * 2);
  // Spike buffer for realistic transients
  const spikeRef = useRef(0);

  useEffect(() => {
    ampRef.current = amplitude;
  }, [amplitude]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width / DPR;
    const H = canvas.height / DPR;

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Smooth lerp amplitude
    smoothAmpRef.current += (ampRef.current - smoothAmpRef.current) * 0.04;
    const amp = smoothAmpRef.current;

    const now = performance.now() / 1000;
    const phase = phaseRef.current + now * 2.5; // scroll speed
    const midY = H / 2;
    const maxA = (H / 2) * 0.78;

    // Occasional random spike
    if (Math.random() < 0.008) spikeRef.current = (Math.random() - 0.5) * 1.5;
    spikeRef.current *= 0.92; // decay

    // Grid lines
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.03)';
    ctx.lineWidth = 0.5;
    for (let gy = 0; gy <= H; gy += H / 4) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }
    for (let gx = 0; gx < W; gx += 50) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }

    // Center baseline
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.05)';
    ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(0, midY); ctx.lineTo(W, midY); ctx.stroke();

    // Build waveform path
    ctx.beginPath();
    const f = band.freq;
    const spike = spikeRef.current;

    for (let x = 0; x <= W; x += 1) {
      const t = x / W;
      // Composite of fundamental + harmonics + burst noise
      let y = 0;
      y += Math.sin(2 * Math.PI * f * t * 0.18 + phase);
      y += 0.35 * Math.sin(2 * Math.PI * f * 1.7 * t * 0.18 + phase * 1.4);
      y += 0.20 * Math.sin(2 * Math.PI * f * 0.4 * t * 0.18 + phase * 0.6);
      y += 0.12 * Math.sin(2 * Math.PI * 47.3 * t * 0.18 + phase * 2.3);
      // Sharp high-freq noise (realistic EEG artifact)
      y += 0.18 * (Math.random() - 0.5);
      // Occasional K-complex / spike
      y += spike * Math.exp(-((t - 0.5) ** 2) * 80);
      // Scale by amplitude
      y *= amp;

      const py = midY + y * maxA;
      if (x === 0) ctx.moveTo(x, py); else ctx.lineTo(x, py);
    }
    ctx.strokeStyle = band.color;
    ctx.lineWidth = 1.2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Glow
    ctx.save();
    ctx.filter = 'blur(3px)';
    ctx.globalAlpha = 0.2;
    ctx.strokeStyle = band.color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    frameRef.current = requestAnimationFrame(draw);
  }, [band]);

  useEffect(() => {
    frameRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frameRef.current);
  }, [draw]);

  // Resize
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      canvas.width = width * DPR;
      canvas.height = height * DPR;
    });
    ro.observe(canvas.parentElement);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="flex-1 min-h-0 flex relative border-b border-[rgba(0,240,255,0.04)] last:border-b-0">
      {/* Label */}
      <div className="w-[110px] shrink-0 flex flex-col justify-center gap-0.5 pl-4 pr-2 border-r border-[rgba(0,240,255,0.04)]">
        <span className="font-mono text-[12px] font-bold tracking-[1.5px]" style={{ color: band.color }}>
          {band.label}
        </span>
        <span className="font-mono text-[9px] text-[#3a6a7a] tracking-wider">{band.range}</span>
        <span className="font-mono text-[8px] text-[#2a5060] tracking-wider uppercase">{band.tag}</span>
      </div>
      {/* Canvas */}
      <div className="flex-1 relative overflow-hidden">
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
        <div className="absolute top-1 right-3 data-value text-[10px] font-medium" style={{ color: band.color, opacity: 0.6 }}>
          {(amplitude * 100).toFixed(0)}%
        </div>
      </div>
    </div>
  );
}

/* ── Main overlay ───────────────────────────────────────────── */

export default function EEGWaveforms({ open, onClose, eegBands }) {
  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />

      {/* Overlay panel */}
      <div className="fixed inset-6 z-50 flex flex-col rounded-2xl overflow-hidden
                      bg-[rgba(0,8,16,0.94)] backdrop-blur-xl border border-[rgba(0,240,255,0.1)]
                      shadow-[0_0_60px_rgba(0,240,255,0.08)]
                      eeg-panel-enter">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-6 py-3 border-b border-[rgba(0,240,255,0.06)]">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-[#00ff88] shadow-[0_0_6px_#00ff88] animate-pulse-slow" />
            <span className="font-mono text-[12px] font-bold tracking-[2px] text-cyan-glow uppercase">
              EEG Frequency Bands
            </span>
            <span className="font-mono text-[10px] text-[#2a5060] tracking-wider">256 Hz / 32 ch / LIVE</span>
          </div>
          <button
            onClick={onClose}
            className="font-mono text-[10px] tracking-[1px] text-[#3a6a7a] hover:text-cyan-glow
                       border border-[rgba(0,240,255,0.1)] hover:border-[rgba(0,240,255,0.25)]
                       px-3 py-1 rounded transition-all duration-200"
          >
            CLOSE
          </button>
        </div>

        {/* 5 stacked channels */}
        <div className="flex-1 flex flex-col min-h-0">
          {BANDS.map((band) => (
            <WaveChannel key={band.key} band={band} amplitude={eegBands?.[band.key] ?? 0.3} />
          ))}
        </div>
      </div>
    </>
  );
}
