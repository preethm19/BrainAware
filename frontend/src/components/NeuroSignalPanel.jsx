import { useRef, useEffect, useCallback, useState } from 'react';

/* ═══════════════════════════════════════════════════════════════
   NeuroSignalPanel — Inline neuro-signal decomposition view
   ═══════════════════════════════════════════════════════════════
   Renders live 250 Hz band-filtered EEG waveforms streamed over
   WebSocket from the FastAPI backend (ws://127.0.0.1:7860/ws/eeg).
   Graceful degradation: when the hardware is disconnected or the
   WebSocket is unavailable, falls back to the original synthetic
   Math.sin() animation driven by eegBands scalar amplitudes.
*/

const DPR = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
const WS_URL = 'ws://127.0.0.1:7860/ws/eeg';
const BUFFER_SIZE = 500;     // 2 seconds @ 250 Hz
const LIVE_TIMEOUT = 3000;   // ms without data → fall back to simulated

const BAND_DEFS = [
  { key: 'delta', label: 'Delta (0.5-4Hz)',  freq: 2,   color: '#E040FB' },
  { key: 'theta', label: 'Theta (4-8Hz)',    freq: 5.5, color: '#FFD740' },
  { key: 'alpha', label: 'Alpha (8-13Hz)',   freq: 10,  color: '#00E676' },
  { key: 'beta',  label: 'Beta (13-30Hz)',   freq: 20,  color: '#448AFF' },
  { key: 'gamma', label: 'Gamma (30-100Hz)', freq: 35,  color: '#FF5252' },
];

const ALL_KEYS = ['raw', 'delta', 'theta', 'alpha', 'beta', 'gamma'];

/* ── Single waveform strip (canvas @ ~60 fps) ──────────────── */

function WaveStrip({
  freq, amplitude, color, height, label,
  isComposite, allBands,
  bandKey, buffersRef, isLiveRef, bufferFillRef,
}) {
  const canvasRef    = useRef(null);
  const ampRef       = useRef(amplitude);
  const smoothAmpRef = useRef(amplitude);
  const allBandsRef  = useRef(allBands);
  const frameRef     = useRef(0);
  const phaseRef     = useRef(Math.random() * Math.PI * 2);
  const spikeRef     = useRef(0);
  const smoothMaxRef = useRef(1);

  useEffect(() => { ampRef.current = amplitude; }, [amplitude]);
  useEffect(() => { allBandsRef.current = allBands; }, [allBands]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width / DPR;
    const H = canvas.height / DPR;
    if (W <= 0 || H <= 0) { frameRef.current = requestAnimationFrame(draw); return; }

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const midY = H / 2;
    const maxA = (H / 2) * 0.78;

    /* Subtle oscilloscope grid */
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.025)';
    ctx.lineWidth = 0.5;
    const gridStep = isComposite ? H / 4 : H / 3;
    for (let gy = gridStep; gy < H; gy += gridStep) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }

    /* Determine live vs fallback */
    const live = isLiveRef?.current;
    const fill = bufferFillRef?.current || 0;
    const bKey = isComposite ? 'raw' : bandKey;
    const buffer = (live && fill > 50 && bKey) ? buffersRef?.current?.[bKey] : null;

    ctx.beginPath();

    if (buffer) {
      /* ═══ LIVE MODE: render real 250 Hz waveform data ═══ */
      const start = Math.max(0, BUFFER_SIZE - fill);
      const len = fill;

      /* Smoothed auto-scale so the trace fills ~78 % of strip height */
      let frameMax = 0;
      for (let i = start; i < BUFFER_SIZE; i++) {
        const a = Math.abs(buffer[i]);
        if (a > frameMax) frameMax = a;
      }
      frameMax = Math.max(frameMax, 1e-6);
      smoothMaxRef.current += (frameMax - smoothMaxRef.current) * 0.08;
      const scale = 1 / smoothMaxRef.current;

      for (let i = start; i < BUFFER_SIZE; i++) {
        const x = ((i - start) / len) * W;
        const y = midY - buffer[i] * scale * maxA;
        if (i === start) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = isComposite ? 1.2 : 1;

    } else {
      /* ═══ FALLBACK: synthetic Math.sin() animation ═══ */
      smoothAmpRef.current += (ampRef.current - smoothAmpRef.current) * 0.04;
      const amp = smoothAmpRef.current;
      const now   = performance.now() / 1000;
      const phase = phaseRef.current + now * 2.5;

      if (Math.random() < 0.006) spikeRef.current = (Math.random() - 0.5) * 1.3;
      spikeRef.current *= 0.93;

      if (isComposite) {
        const bands = allBandsRef.current || {};
        for (let x = 0; x <= W; x++) {
          const t = x / W;
          let y = 0;
          for (const b of BAND_DEFS) {
            const bAmp = bands[b.key] ?? 0.3;
            y += bAmp * Math.sin(2 * Math.PI * b.freq * t * 0.18 + phase + b.freq * 0.12);
            y += bAmp * 0.18 * Math.sin(2 * Math.PI * b.freq * 2.1 * t * 0.18 + phase * 1.5);
          }
          y += 0.12 * (Math.random() - 0.5);
          y += spikeRef.current * Math.exp(-((t - 0.5) ** 2) * 60);
          y *= 0.28;
          const py = midY + y * maxA;
          if (x === 0) ctx.moveTo(x, py); else ctx.lineTo(x, py);
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
      } else {
        for (let x = 0; x <= W; x++) {
          const t = x / W;
          let y = Math.sin(2 * Math.PI * freq * t * 0.18 + phase);
          y += 0.28 * Math.sin(2 * Math.PI * freq * 1.7 * t * 0.18 + phase * 1.4);
          y += 0.16 * Math.sin(2 * Math.PI * freq * 0.4 * t * 0.18 + phase * 0.6);
          y += 0.14 * (Math.random() - 0.5);
          y += spikeRef.current * Math.exp(-((t - 0.5) ** 2) * 80);
          y *= amp;
          const py = midY + y * maxA;
          if (x === 0) ctx.moveTo(x, py); else ctx.lineTo(x, py);
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
      }
    }

    ctx.lineJoin = 'round';
    ctx.stroke();

    /* Neon glow layer */
    ctx.save();
    ctx.filter = 'blur(2px)';
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = isComposite ? 2.5 : 1.8;
    ctx.stroke();
    ctx.restore();

    frameRef.current = requestAnimationFrame(draw);
  }, [freq, color, isComposite, bandKey]);

  /* Start / stop animation loop */
  useEffect(() => {
    frameRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frameRef.current);
  }, [draw]);

  /* Resize canvas to fill container */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    const resize = () => {
      const rect = parent.getBoundingClientRect();
      if (rect.width > 0) {
        canvas.width  = rect.width * DPR;
        canvas.height = height * DPR;
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(parent);
    return () => ro.disconnect();
  }, [height]);

  return (
    <div className="relative overflow-hidden" style={{ height }}>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      <span
        className="absolute top-0.5 left-1.5 font-mono font-bold tracking-[0.5px] z-10 pointer-events-none"
        style={{
          color: isComposite ? '#8ab4d0' : color,
          fontSize: isComposite ? '9px' : '8px',
          textShadow: '0 0 6px rgba(0,0,0,0.9), 0 1px 2px rgba(0,0,0,0.5)',
        }}
      >
        {label}
      </span>
    </div>
  );
}

/* ── Main panel ─────────────────────────────────────────────── */

export default function NeuroSignalPanel({ eegBands }) {
  /* ── WebSocket connection + ring buffers ─────────────────── */
  const wsRef             = useRef(null);
  const isLiveRef         = useRef(false);
  const [isLive, setIsLive] = useState(false);
  const lastMsgTimeRef    = useRef(0);
  const bufferFillRef     = useRef(0);
  const reconnectTimerRef = useRef(null);

  const buffersRef = useRef({
    raw:   new Float32Array(BUFFER_SIZE),
    delta: new Float32Array(BUFFER_SIZE),
    theta: new Float32Array(BUFFER_SIZE),
    alpha: new Float32Array(BUFFER_SIZE),
    beta:  new Float32Array(BUFFER_SIZE),
    gamma: new Float32Array(BUFFER_SIZE),
  });

  useEffect(() => {
    function connect() {
      try {
        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (msg.type !== 'eeg_chunk' || !msg.is_live) return;

            lastMsgTimeRef.current = performance.now();
            if (!isLiveRef.current) {
              isLiveRef.current = true;
              setIsLive(true);
            }

            const bufs = buffersRef.current;
            for (const key of ALL_KEYS) {
              const incoming = msg[key];
              if (!incoming || incoming.length === 0) continue;
              const buf = bufs[key];
              const n = incoming.length;
              buf.copyWithin(0, n);
              for (let i = 0; i < n; i++) buf[BUFFER_SIZE - n + i] = incoming[i];
            }
            const rawLen = msg.raw?.length || 0;
            bufferFillRef.current = Math.min(bufferFillRef.current + rawLen, BUFFER_SIZE);
          } catch { /* malformed message */ }
        };

        ws.onclose = () => {
          reconnectTimerRef.current = setTimeout(connect, 2000);
        };
        ws.onerror = () => ws.close();
      } catch {
        reconnectTimerRef.current = setTimeout(connect, 2000);
      }
    }

    connect();

    /* Liveness watchdog: no data for LIVE_TIMEOUT → simulated mode */
    const watchdog = setInterval(() => {
      if (isLiveRef.current && performance.now() - lastMsgTimeRef.current > LIVE_TIMEOUT) {
        isLiveRef.current = false;
        setIsLive(false);
        bufferFillRef.current = 0;
        for (const key of ALL_KEYS) buffersRef.current[key].fill(0);
      }
    }, 1000);

    return () => {
      clearInterval(watchdog);
      clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, []);

  /* ── Dynamic stats row ───────────────────────────────────── */
  const stats = [
    { label: 'SAMPLE RATE', value: '250 Hz' },
    { label: 'ACTIVE CHANNELS', value: '5' },
    { label: 'MAIN ARTIFACTS', value: 'Filtered' },
    { label: 'SOURCE', value: isLive ? 'LIVE' : 'Simulated' },
  ];

  return (
    <section>
      <p className="section-label mb-2">
        Neuro-Signal Decomposition
        {isLive && <span className="ml-1.5 text-[#00ff88] text-[8px]">(LIVE 250Hz)</span>}
      </p>

      <div className="glass-panel rounded-xl overflow-hidden border border-[rgba(0,240,255,0.06)]">
        {/* ── Stats header row ─────────────────────────────── */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-[rgba(0,240,255,0.06)]">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col items-center">
              <span className="font-mono text-[7px] text-[#3a6a7a] tracking-[0.8px] uppercase leading-tight">
                {s.label}
              </span>
              <span className={`font-mono text-[10px] font-bold ${s.value === 'LIVE' ? 'text-[#00ff88]' : 'text-cyan-glow'}`}>
                {s.value}
              </span>
            </div>
          ))}
        </div>

        {/* ── Composite raw signal (taller) ────────────────── */}
        <div className="border-b border-[rgba(0,240,255,0.06)]">
          <WaveStrip
            freq={0}
            amplitude={0.6}
            color="#c0deff"
            height={80}
            label="RAW INPUT SIGNAL (COMPOSITE)"
            isComposite
            allBands={eegBands}
            bandKey="raw"
            buffersRef={buffersRef}
            isLiveRef={isLiveRef}
            bufferFillRef={bufferFillRef}
          />
        </div>

        {/* ── Individual band decompositions ────────────────── */}
        {BAND_DEFS.map((band, i) => (
          <div
            key={band.key}
            className={i < BAND_DEFS.length - 1 ? 'border-b border-[rgba(0,240,255,0.04)]' : ''}
          >
            <WaveStrip
              freq={band.freq}
              amplitude={eegBands?.[band.key] ?? 0.3}
              color={band.color}
              height={32}
              label={band.label}
              bandKey={band.key}
              buffersRef={buffersRef}
              isLiveRef={isLiveRef}
              bufferFillRef={bufferFillRef}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
