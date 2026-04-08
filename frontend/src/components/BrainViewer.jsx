import { useRef, useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import clsx from 'clsx';

/* ═══════════════════════════════════════════════════════════════════
   BrainViewer — Spline 3D brain with mood-reactive glassmorphic
   hotspot overlays, view tabs, and spring-back orbit rotation.

   Features:
   • Spline scene fills the main content area with a dark grid BG
   • Mouse drag rotates the brain; on release it springs back to
     the default centered position with smooth easing
   • 3 view tabs (SAGITTAL | AXIAL | CORONAL) at the bottom
   • Mood-based hotspot labels projected onto the Spline canvas
     via 3D → 2D perspective mapping tracked by pointer capture
   ══════════════════════════════════════════════════════════════════ */

// ── Spline scene URL ─────────────────────────────────────────────
const SPLINE_SCENE_URL = 'https://prod.spline.design/sr1efUAW0vsXZWzw/scene.splinecode?v=2';

// ── Lazy-load Spline for code-splitting ──────────────────────────
const SplineLazy = lazy(() => import('@splinetool/react-spline'));

// ── Auto-rotation speed (rad / frame at ~60 fps) ─────────────────
const ROTATION_SPEED = 0.001;

// ── Pointer-drag sensitivity (rad / px) ──────────────────────────
const DRAG_SENSITIVITY = 0.007;

// ── Spring-back lerp factor (0–1, higher = snappier return) ──────
const SPRING_FACTOR = 0.06;

// ── Mood → colour palette ────────────────────────────────────────
const MOOD_COLOR = {
  Relaxed:  '#00ff88',
  Neutral:  '#00f0ff',
  Stressed: '#ffaa00',
  Anxious:  '#ff3355',
};

// ── Mood → brain-region 3D anchor point (unit sphere)
//    x = right(+)/left(−)  y = superior(+)/inferior(−)
//    z = anterior(+)/posterior(−) ──────────────────────────────────
const MOOD_REGION = {
  Stressed: { label: 'Prefrontal Cortex',    sublabel: 'Executive Function / Stress Response', pt: { x:  0.05, y:  0.60, z:  0.75 } },
  Anxious:  { label: 'Amygdala / Limbic',    sublabel: 'Fear & Anxiety Processing',           pt: { x: -0.52, y: -0.12, z:  0.28 } },
  Relaxed:  { label: 'Default Mode Network', sublabel: 'Resting State / Calm',                pt: { x:  0.08, y:  0.28, z: -0.72 } },
  Neutral:  { label: 'Thalamus',             sublabel: 'Central Relay / Resting',             pt: { x:  0.00, y: -0.05, z:  0.08 } },
};

/* ══════════════════════════════════════════════════════════════════
   3D → 2D perspective projection
   Rotates a 3D region anchor by the current yaw / pitch, then maps
   it to screen-space coordinates within the container.
   ══════════════════════════════════════════════════════════════════ */
function project(pt, rot, W, H) {
  const { yaw, pitch } = rot;
  const cY = Math.cos(yaw),   sY = Math.sin(yaw);
  const cX = Math.cos(pitch), sX = Math.sin(pitch);
  const x1 =  pt.x * cY + pt.z * sY;
  const z1 = -pt.x * sY + pt.z * cY;
  const y2 =  pt.y * cX - z1 * sX;
  const z2 =  pt.y * sX + z1 * cX;
  const cam = 3.2;
  const sc  = cam / (cam + z2 * 0.55);
  const R   = Math.min(W, H) * 0.38;
  return { x: W / 2 + x1 * sc * R, y: H / 2 - y2 * sc * R, depth: z2, visible: z2 > -0.25 };
}

/* ══════════════════════════════════════════════════════════════════
   HotspotBubble — Glassmorphic callout with SVG connector
   Includes dual pulsing rings, dashed marching-ants connector,
   region label, sublabel, and α / β / θ micro-readout.
   ══════════════════════════════════════════════════════════════════ */
function HotspotBubble({ hotspot, region, moodColor, eegBands, W, H, moodKey }) {
  const [visible, setVisible] = useState(false);
  const prevMood = useRef(moodKey);

  // Smooth fade-in on mood change
  useEffect(() => {
    if (moodKey !== prevMood.current) { setVisible(false); prevMood.current = moodKey; }
    const t = setTimeout(() => setVisible(true), 150);
    return () => clearTimeout(t);
  }, [moodKey]);

  // Position card on opposite side of anchor to avoid overlap
  const bOffX = hotspot.x > W * 0.55 ? -210 : 28;
  const bOffY = hotspot.y > H * 0.65 ? -80 : hotspot.y < H * 0.25 ? 28 : -40;
  const lineEndX = bOffX > 0 ? hotspot.x + bOffX - 4 : hotspot.x + bOffX + 200;
  const lineEndY = hotspot.y + bOffY + 30;

  return (
    <div
      className={clsx('transition-all duration-500', visible ? 'opacity-100 scale-100' : 'opacity-0 scale-90')}
      style={{ transformOrigin: `${hotspot.x}px ${hotspot.y}px` }}
    >
      {/* SVG layer: pulsing rings + anchor dot + dashed connector */}
      <svg className="absolute inset-0 w-full h-full" style={{ overflow: 'visible', pointerEvents: 'none' }} aria-hidden="true">
        {/* Expanding ring 1 */}
        <circle cx={hotspot.x} cy={hotspot.y} r="10" fill="none"
          stroke={moodColor} strokeWidth="1.5" opacity="0.6">
          <animate attributeName="r"       values="8;24;8"    dur="2.4s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.6;0;0.6" dur="2.4s" repeatCount="indefinite" />
        </circle>
        {/* Expanding ring 2 (phase offset) */}
        <circle cx={hotspot.x} cy={hotspot.y} r="10" fill="none"
          stroke={moodColor} strokeWidth="1" opacity="0.3">
          <animate attributeName="r"       values="12;30;12"  dur="2.4s" begin="0.7s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.3;0;0.3" dur="2.4s" begin="0.7s" repeatCount="indefinite" />
        </circle>
        {/* Solid anchor dot */}
        <circle cx={hotspot.x} cy={hotspot.y} r="5" fill={moodColor} opacity="0.9"
          style={{ filter: `drop-shadow(0 0 8px ${moodColor})` }} />
        {/* Inner bright core */}
        <circle cx={hotspot.x} cy={hotspot.y} r="2" fill="white" opacity="0.85" />
        {/* Dashed marching-ants connector */}
        <line x1={hotspot.x} y1={hotspot.y} x2={lineEndX} y2={lineEndY}
          stroke={moodColor} strokeWidth="1.2" strokeDasharray="6,4" opacity="0.5">
          <animate attributeName="strokeDashoffset" values="0;20" dur="1.5s" repeatCount="indefinite" />
        </line>
      </svg>

      {/* Glassmorphic info bubble */}
      <div className="absolute rounded-xl px-4 py-3 border"
        style={{
          left: hotspot.x + bOffX, top: hotspot.y + bOffY,
          borderColor: moodColor + '50',
          boxShadow: `0 0 30px ${moodColor}20, 0 0 1px ${moodColor}80, inset 0 0 20px rgba(0,0,0,0.3)`,
          minWidth: 205,
          transition: 'left 60ms linear, top 60ms linear',
          backdropFilter: 'blur(16px)',
          background: 'rgba(0, 8, 16, 0.78)',
        }}>
        <div className="flex items-start gap-2.5">
          {/* Glowing status badge */}
          <div className="relative mt-1 shrink-0">
            <div className="w-2.5 h-2.5 rounded-full"
              style={{ background: moodColor, boxShadow: `0 0 10px ${moodColor}, 0 0 4px ${moodColor}` }} />
            <div className="absolute inset-0 w-2.5 h-2.5 rounded-full animate-ping"
              style={{ background: moodColor, opacity: 0.3 }} />
          </div>
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-bold tracking-[0.8px] leading-tight"
              style={{ color: moodColor }}>
              {region.label}
            </p>
            <p className="font-mono text-[9px] text-[#5a8a9a] tracking-[0.4px] mt-1 leading-tight">
              {region.sublabel}
            </p>
            {/* Gradient separator */}
            <div className="mt-2 h-px w-full"
              style={{ background: `linear-gradient(90deg, ${moodColor}55, transparent)` }} />
            {/* EEG band micro-readout */}
            <div className="flex items-center gap-3 mt-1.5">
              <p className="font-mono text-[8px] text-[#3a6a7a] tracking-[0.3px]">
                α {((eegBands?.alpha ?? 0.5) * 100).toFixed(0)}%
              </p>
              <p className="font-mono text-[8px] text-[#3a6a7a] tracking-[0.3px]">
                β {((eegBands?.beta ?? 0.5) * 100).toFixed(0)}%
              </p>
              <p className="font-mono text-[8px] text-[#3a6a7a] tracking-[0.3px]">
                θ {((eegBands?.theta ?? 0.5) * 100).toFixed(0)}%
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   Renders the Spline 3D brain with mood-reactive HTML overlays,
   spring-back drag rotation, and view tabs.
   Props:
     brain    — { activeRegion, neuralActivity, dominantFreq }
     mood     — { current, confidence }
     eegBands — { alpha, beta, theta, delta, gamma }
   ══════════════════════════════════════════════════════════════════ */
export default function BrainViewer({ brain, mood, eegBands }) {
  const containerRef = useRef(null);
  const appRef       = useRef(null);     // Spline Application instance
  const brainObjRef  = useRef(null);     // Spline brain mesh (for auto-rotation)

  // Rotation refs (mutable for RAF loop; React state for re-renders)
  const rotRef       = useRef({ yaw: 0, pitch: 0 });
  const dragOffRef   = useRef({ yaw: 0, pitch: 0 }); // drag offset (springs back to 0)
  const dragRef      = useRef({ active: false, x: 0, y: 0 });
  const rafRef       = useRef(null);
  const frameRef     = useRef(0);

  const [size,     setSize]     = useState({ w: 900, h: 600 });
  const [rotation, setRotation] = useState({ yaw: 0, pitch: 0 });
  const [loaded,   setLoaded]   = useState(false);
  const [viewMode, setViewMode] = useState('AXIAL');

  const moodKey    = mood?.current    || 'Neutral';
  const moodColor  = MOOD_COLOR[moodKey]  || '#00f0ff';
  const regionData = MOOD_REGION[moodKey] || MOOD_REGION.Neutral;
  const confidence = mood?.confidence ?? 0;

  /* ── Container size tracking ────────────────────────────────── */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) =>
      setSize({ w: e.contentRect.width, h: e.contentRect.height })
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ── Pointer-capture orbit tracking ─────────────────────────────
     Captures pointer events in the capture phase (before Spline
     consumes them) to mirror drag as yaw / pitch deltas.
     On release, the drag offset springs back to zero. ──────────── */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const down = (e) => {
      dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    };
    const move = (e) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      dragRef.current.x = e.clientX;
      dragRef.current.y = e.clientY;
      dragOffRef.current.yaw  += dx * DRAG_SENSITIVITY;
      dragOffRef.current.pitch = Math.max(-1.2, Math.min(1.2, dragOffRef.current.pitch + dy * DRAG_SENSITIVITY));
    };
    const up = () => { dragRef.current.active = false; };
    el.addEventListener('pointerdown',   down, true);
    el.addEventListener('pointermove',   move, true);
    el.addEventListener('pointerup',     up,   true);
    el.addEventListener('pointercancel', up,   true);
    return () => {
      el.removeEventListener('pointerdown',   down, true);
      el.removeEventListener('pointermove',   move, true);
      el.removeEventListener('pointerup',     up,   true);
      el.removeEventListener('pointercancel', up,   true);
    };
  }, []);

  /* ── Spline onLoad handler ──────────────────────────────────────
     Receives the Application instance. Searches for the brain mesh
     by common names; starts a combined auto-rotation + spring-back
     animation loop. ────────────────────────────────────────────── */
  const onSplineLoad = useCallback((splineApp) => {
    setLoaded(true);
    appRef.current = splineApp;

    // Attempt to locate the brain mesh for programmatic rotation
    let brainObj = null;
    const names = ['brain', 'Brain', 'Mesh', 'mesh', 'Group', 'group', 'Object', 'Scene'];
    for (const name of names) {
      try {
        const obj = splineApp.findObjectByName(name);
        if (obj) { brainObj = obj; break; }
      } catch { /* name not found — continue */ }
    }
    brainObjRef.current = brainObj;

    // Main animation loop: auto-rotation + spring-back
    const tick = () => {
      // 1. Auto-rotation (continuous slow drift)
      rotRef.current.yaw += ROTATION_SPEED;

      // 2. Spring-back: lerp drag offset toward zero when not dragging
      if (!dragRef.current.active) {
        dragOffRef.current.yaw   *= (1 - SPRING_FACTOR);
        dragOffRef.current.pitch *= (1 - SPRING_FACTOR);
        // Snap to zero when close enough
        if (Math.abs(dragOffRef.current.yaw) < 0.001) dragOffRef.current.yaw = 0;
        if (Math.abs(dragOffRef.current.pitch) < 0.001) dragOffRef.current.pitch = 0;
      }

      // 3. Composite rotation = auto-drift + user drag offset
      const compYaw   = rotRef.current.yaw + dragOffRef.current.yaw;
      const compPitch = dragOffRef.current.pitch;

      // 4. Rotate the Spline brain mesh if accessible
      if (brainObjRef.current) {
        try { brainObjRef.current.rotation.y = compYaw; }
        catch { brainObjRef.current = null; }
      }

      // 5. Update React state at ~20 Hz for smooth but efficient re-renders
      frameRef.current++;
      if (frameRef.current % 3 === 0) {
        setRotation({ yaw: compYaw, pitch: compPitch });
      }

      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  // Cleanup RAF
  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  /* ── Project active brain region to 2D screen coordinates ───── */
  const hotspot = useMemo(
    () => project(regionData.pt, rotation, size.w, size.h),
    [regionData, rotation, size]
  );

  return (
    <div ref={containerRef} className="flex-1 relative min-w-0 border-x border-panel-border overflow-hidden"
      style={{ background: '#000408' }}>

      {/* ── Dark futuristic grid background (prevents Spline from overriding) ── */}
      <div className="absolute inset-0 pointer-events-none z-0"
        style={{
          backgroundImage:
            'linear-gradient(rgba(0,240,255,0.03) 1px, transparent 1px),' +
            'linear-gradient(90deg, rgba(0,240,255,0.03) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }} />

      {/* ── Spline 3D brain canvas ──────────────────────────── */}
      <Suspense fallback={
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 z-20">
          <div className="w-10 h-10 border-2 border-cyan-glow border-t-transparent rounded-full animate-spin" />
          <span className="font-mono text-[10px] tracking-[2px] text-[#3a6a7a] uppercase">
            Loading Neural Model…
          </span>
        </div>
      }>
        <SplineLazy
          scene={SPLINE_SCENE_URL}
          onLoad={onSplineLoad}
          style={{ width: '100%', height: '100%', position: 'absolute', inset: 0, zIndex: 1 }}
        />
      </Suspense>

      {/* ── Radial vignette over Spline ────────────────────── */}
      <div className="absolute inset-0 pointer-events-none z-[2]"
        style={{ background: 'radial-gradient(ellipse at center, transparent 40%, rgba(0,2,5,0.80) 100%)' }} />

      {/* ── HTML overlays (pointer-events-none so Spline stays interactive) ── */}
      <div className="absolute inset-0 pointer-events-none select-none z-10">

        {/* Top-center: scan sequence tag */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2">
          <div className="glass-panel rounded-md px-4 py-1.5 border border-cyan-glow/20">
            <span className="font-mono text-[10px] text-cyan-glow tracking-[2px] uppercase">
              SCAN_SEQ: T2_{viewMode}_04
            </span>
          </div>
        </div>

        {/* Top-right: mood indicator pill */}
        <div className="absolute top-4 right-5">
          <div className="glass-panel rounded-full px-4 py-1.5 flex items-center gap-2 border"
            style={{ borderColor: moodColor + '30' }}>
            <span className="w-2 h-2 rounded-full animate-pulse"
              style={{ background: moodColor, boxShadow: `0 0 10px ${moodColor}` }} />
            <span className="font-mono text-[10px] font-bold tracking-[1.5px] uppercase"
              style={{ color: moodColor }}>
              {moodKey}
            </span>
            <span className="font-mono text-[9px] text-[#3a6a7a]">
              {(confidence * 100).toFixed(0)}%
            </span>
          </div>
        </div>

        {/* Mood-reactive hotspot bubble (tracks rotation projection) */}
        {hotspot.visible && moodKey !== 'Neutral' && (
          <HotspotBubble hotspot={hotspot} region={regionData} moodColor={moodColor}
            eegBands={eegBands} W={size.w} H={size.h} moodKey={moodKey} />
        )}

        {/* Neutral mode: minimal centered indicator */}
        {moodKey === 'Neutral' && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-40
                          transition-opacity duration-700">
            <div className="glass-panel rounded-lg px-4 py-2 border border-cyan-glow/15 text-center">
              <p className="font-mono text-[10px] text-cyan-glow tracking-[2px]">RESTING STATE</p>
              <p className="font-mono text-[8px] text-[#3a6a7a] mt-0.5">No significant neural activation</p>
            </div>
          </div>
        )}

        {/* Bottom-left: active region card */}
        <div className="absolute bottom-16 left-4">
          <div className="glass-panel rounded-lg px-3 py-2 border-l-2"
            style={{ borderLeftColor: moodColor + '55' }}>
            <p className="font-mono text-[9px] tracking-[1.5px] text-[#3a6a7a] uppercase mb-0.5">Active Region</p>
            <p className="font-mono text-[12px] font-semibold text-cyan-glow">
              {brain?.activeRegion ?? '--'}
            </p>
          </div>
        </div>

        {/* Bottom-right: neural activity card */}
        <div className="absolute bottom-16 right-4">
          <div className="glass-panel rounded-lg px-3 py-2 border-r-2"
            style={{ borderRightColor: moodColor + '55' }}>
            <p className="font-mono text-[9px] tracking-[1.5px] text-[#3a6a7a] uppercase mb-0.5">Neural Activity</p>
            <div className="flex items-baseline gap-2">
              <span className="data-value text-[20px] font-bold" style={{ color: moodColor }}>
                {(brain?.neuralActivity ?? 0).toFixed(2)}
              </span>
              <span className="font-mono text-[10px] text-[#3a6a7a]">
                {brain?.dominantFreq ?? '--'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── View tabs: SAGITTAL | AXIAL | CORONAL ─────────────── */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20">
        <div className="flex border border-panel-border rounded bg-[rgba(0,10,20,0.7)] backdrop-blur px-1 py-1 gap-1
                        shadow-[0_0_20px_rgba(0,240,255,0.06)] pointer-events-auto">
          {['SAGITTAL', 'AXIAL', 'CORONAL'].map((m) => (
            <button key={m} onClick={() => setViewMode(m)}
              className={clsx(
                'font-mono text-[10px] font-bold tracking-[2px] px-5 py-1.5 rounded transition-all duration-300',
                viewMode === m
                  ? 'bg-cyan-glow text-black shadow-[0_0_10px_rgba(0,240,255,0.45)]'
                  : 'text-[#4a8a9a] hover:text-cyan-glow hover:bg-[rgba(0,240,255,0.05)]'
              )}
            >{m}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
