import { useRef, useState, useEffect, useMemo, useCallback, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import clsx from 'clsx';

/* ═══════════════════════════════════════════════════════════════════
   BrainViewer — React Three Fiber glTF brain with mood-reactive
   automatic dual-axis rotation and HUD-style callout overlays.

   When mood changes (Stressed / Anxious / Relaxed / Neutral) the
   brain smoothly rotates on BOTH Y and X axes so the highlighted
   region faces directly toward the camera. A futuristic HUD label
   with angular brackets, connector arm, and scanning effects fades
   in once rotation settles, pointing precisely at the projected
   3D anchor point.

   Quaternion slerp gives natural, gimbal-lock-free rotation with
   full 360° freedom. View tabs are removed — auto-rotation covers
   all angles automatically.
   ══════════════════════════════════════════════════════════════════ */

// ── Path to the local glTF file served from public/ ──────────────
const GLTF_PATH = '/spline_models/brain_model.gltf';

// ── Default camera position (front-facing, slightly above) ───────
const DEFAULT_CAM = new THREE.Vector3(0, 0.3, 4.5);

// ── Mood → colour palette ────────────────────────────────────────
const MOOD_COLOR = {
  Relaxed:  '#00ff88',
  Neutral:  '#00f0ff',
  Stressed: '#ffaa00',
  Anxious:  '#ff3355',
};

// ── Mood → brain-region 3D anchor & metadata
//    Coordinates are in brain-local space (unit sphere):
//    x = right(+)/left(−)  y = superior(+)/inferior(−)
//    z = anterior(+)/posterior(−) ──────────────────────────────────
const MOOD_REGION = {
  Stressed: { label: 'PREFRONTAL CORTEX',    sublabel: 'Executive Function / Stress Response', code: 'PFC-D9',  pt: { x:  0.05, y:  0.60, z:  0.75 } },
  Anxious:  { label: 'AMYGDALA / LIMBIC',    sublabel: 'Fear & Anxiety Processing',           code: 'AMG-L4',  pt: { x: -0.52, y: -0.12, z:  0.28 } },
  Relaxed:  { label: 'DEFAULT MODE NETWORK', sublabel: 'Resting State / Calm',                code: 'DMN-P7',  pt: { x:  0.08, y:  0.28, z: -0.72 } },
  Neutral:  { label: 'THALAMUS',             sublabel: 'Central Relay / Resting',             code: 'THL-C0',  pt: { x:  0.00, y: -0.05, z:  0.08 } },
};

/* ══════════════════════════════════════════════════════════════════
   Quaternion rotation helper
   ══════════════════════════════════════════════════════════════════
   Given a region anchor point in brain-local space, compute the
   quaternion that rotates the brain so that anchor faces directly
   toward the camera.

   How it works:
   1. The camera sits on the +Z side (DEFAULT_CAM ≈ (0, 0.3, 4.5)),
      so a point is "facing the camera" when it points toward +Z.
   2. We normalise the anchor point to get its direction.
   3. We find the rotation FROM that direction TO (0, 0, 1).
   4. Applying that rotation to the brain group swings the anchor
      to face the camera — on BOTH Y (horizontal) and X (vertical)
      axes simultaneously.
   ══════════════════════════════════════════════════════════════════ */
const _from = new THREE.Vector3();
const _to   = new THREE.Vector3(0, 0, 1);

function computeTargetQuat(regionPt) {
  _from.set(regionPt.x, regionPt.y, regionPt.z).normalize();
  const q = new THREE.Quaternion();
  q.setFromUnitVectors(_from, _to);
  return q;
}

/* ══════════════════════════════════════════════════════════════════
   R3F sub-components (rendered inside <Canvas>)
   ══════════════════════════════════════════════════════════════════ */

// ── BrainModel ───────────────────────────────────────────────────
// Loads the glTF brain, slerps toward targetQuat each frame, moves
// the glow sphere, and projects the anchor point to screen coords.
function BrainModel({ groupRef, targetQuat, moodKey, eegBands, regionPt, onProject, onSettled }) {
  const { scene } = useGLTF(GLTF_PATH);
  const projVec   = useRef(new THREE.Vector3());
  const settled   = useRef(false);

  // Centre & scale the model on first mount
  useEffect(() => {
    if (!scene) return;
    const box    = new THREE.Box3().setFromObject(scene);
    const center = box.getCenter(new THREE.Vector3());
    const sz     = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(sz.x, sz.y, sz.z);
    const scale  = 2.2 / maxDim;
    scene.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    scene.scale.setScalar(scale);
    scene.traverse((child) => {
      if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; }
    });
  }, [scene]);

  // Reset settled flag when target changes
  useEffect(() => { settled.current = false; }, [targetQuat]);

  useFrame(({ camera, size, clock }, delta) => {
    if (!groupRef.current) return;

    /* ─ 1. Quaternion slerp — dual-axis smooth rotation ────────
       Exponential decay: speed=3.0 → ~95% settled in 1 s.
       Slerp guarantees the shortest great-circle path with no
       gimbal lock, giving natural rotation on any axis combo.  */
    const speed = 3.0;
    const t = 1 - Math.exp(-speed * delta);
    groupRef.current.quaternion.slerp(targetQuat, t);

    // Detect when rotation has essentially settled (< 0.5° left)
    const angularDist = groupRef.current.quaternion.angleTo(targetQuat);
    if (!settled.current && angularDist < 0.01) {
      settled.current = true;
      onSettled();
    }

    /* ─ 2. Subtle breathing scale ───────────────────────────── */
    groupRef.current.scale.setScalar(1 + 0.003 * Math.sin(clock.elapsedTime));

    /* ─ 4. Project anchor to screen coords via Three.js ─────── */
    groupRef.current.updateWorldMatrix(true, false);
    projVec.current.set(regionPt.x, regionPt.y, regionPt.z);
    groupRef.current.localToWorld(projVec.current);
    projVec.current.project(camera);
    const sx  = ( projVec.current.x * 0.5 + 0.5) * size.width;
    const sy  = (-projVec.current.y * 0.5 + 0.5) * size.height;
    const vis = projVec.current.z > 0 && projVec.current.z < 1;
    onProject(sx, sy, vis);
  });

  const c = MOOD_COLOR[moodKey] || '#00f0ff';
  return (
    <group ref={groupRef}>
      <primitive object={scene} />
    </group>
  );
}

// ── CameraSpringBack ─────────────────────────────────────────────
// Lerps the camera back to the default position when the user
// releases drag (OrbitControls). Keeps brain centered after rotate.
function CameraSpringBack({ controlsRef }) {
  const dragging = useRef(false);

  useFrame((_, delta) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const cam = ctrl.object;
    if (!cam) return;
    if (!dragging.current) {
      const dist = cam.position.distanceTo(DEFAULT_CAM);
      if (dist > 0.02) { cam.position.lerp(DEFAULT_CAM, delta * 2.5); ctrl.update(); }
    }
  });

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const onStart = () => { dragging.current = true; };
    const onEnd   = () => { dragging.current = false; };
    ctrl.addEventListener('start', onStart);
    ctrl.addEventListener('end',   onEnd);
    return () => { ctrl.removeEventListener('start', onStart); ctrl.removeEventListener('end', onEnd); };
  }, [controlsRef]);

  return null;
}

// ── HoloRings ────────────────────────────────────────────────────
function HoloRings() {
  const ref = useRef();
  useFrame((_, delta) => { if (ref.current) ref.current.rotation.y -= delta * 0.05; });
  return (
    <group ref={ref}>
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={1.8}>
        <torusGeometry args={[1, 0.003, 16, 100]} />
        <meshBasicMaterial color="#00f0ff" transparent opacity={0.15} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={1.5}>
        <torusGeometry args={[1, 0.001, 16, 100]} />
        <meshBasicMaterial color="#00f0ff" transparent opacity={0.05} />
      </mesh>
    </group>
  );
}

/* ══════════════════════════════════════════════════════════════════
   HudCallout — Futuristic HUD-style label with angular bracket
   frame, glowing connector arm, scanning effect, and micro data.

   Inspired by the attached HUD Elements Set reference:
   ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ───┐
   ╱  ◉ PREFRONTAL CORTEX   PFC-D9  00:52  │
   │    Executive Function / Stress         │
   │    ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬   │
   │    α 72%   β 85%   θ 28%              │
   └────────────────────────────────────────┘
          \
           \ ← glowing connector arm
            ●  ← pulsing anchor on brain
   ══════════════════════════════════════════════════════════════════ */
function HudCallout({ hotspot, region, moodColor, eegBands, W, H, moodKey, show }) {
  const [visible, setVisible] = useState(false);
  const prevMood = useRef(moodKey);

  // Re-trigger fade-in on mood change (waits for rotation to settle)
  useEffect(() => {
    if (moodKey !== prevMood.current) { setVisible(false); prevMood.current = moodKey; }
  }, [moodKey]);

  useEffect(() => {
    if (!show) { setVisible(false); return; }
    const t = setTimeout(() => setVisible(true), 120);
    return () => clearTimeout(t);
  }, [show]);

  /* ── Compute label placement on opposite side of the anchor ── */
  const onRight   = hotspot.x < W * 0.5;
  const HUD_W     = 240;
  const HUD_H     = 100;
  const ARM_LEN   = 60;
  const ELBOW_LEN = 30;

  // Card position: offset from anchor, always away from center
  const cardX = onRight ? hotspot.x + ARM_LEN + ELBOW_LEN : hotspot.x - ARM_LEN - ELBOW_LEN - HUD_W;
  const cardY = hotspot.y < H * 0.4
    ? hotspot.y + 10
    : hotspot.y - HUD_H - 10;

  // Connector arm: anchor → elbow → card edge (L-shaped)
  const elbowX = onRight ? hotspot.x + ARM_LEN : hotspot.x - ARM_LEN;
  const elbowY = hotspot.y;
  const cardEdgeX = onRight ? cardX : cardX + HUD_W;
  const cardEdgeY = cardY + HUD_H * 0.35;

  // Running timestamp effect
  const [ts, setTs] = useState('00:00:00');
  useEffect(() => {
    const id = setInterval(() => {
      const d = new Date();
      setTs(d.toTimeString().slice(0, 8));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      className={clsx('transition-all', visible ? 'opacity-100' : 'opacity-0')}
      style={{ transitionDuration: '600ms', transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)' }}
    >
      {/* ── SVG overlay: anchor rings + connector arm ──────────── */}
      <svg className="absolute inset-0 w-full h-full" style={{ overflow: 'visible', pointerEvents: 'none' }} aria-hidden="true">
        <defs>
          <filter id={`hud-glow-${moodKey}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        {/* Solid anchor dot with bright core */}
        <circle cx={hotspot.x} cy={hotspot.y} r="4" fill={moodColor} opacity="0.9"
          filter={`url(#hud-glow-${moodKey})`} />
        <circle cx={hotspot.x} cy={hotspot.y} r="1.5" fill="#fff" opacity="0.95" />

        {/* L-shaped connector arm with animated dashes */}
        <polyline
          points={`${hotspot.x},${hotspot.y} ${elbowX},${elbowY} ${cardEdgeX},${cardEdgeY}`}
          fill="none" stroke={moodColor} strokeWidth="1.2" opacity="0.6"
          strokeDasharray="8,4"
          filter={`url(#hud-glow-${moodKey})`}
        >
          <animate attributeName="stroke-dashoffset" values="0;24" dur="1.5s" repeatCount="indefinite" />
        </polyline>

        {/* Small diamond at elbow joint */}
        <polygon
          points={`${elbowX},${elbowY - 3} ${elbowX + 3},${elbowY} ${elbowX},${elbowY + 3} ${elbowX - 3},${elbowY}`}
          fill={moodColor} opacity="0.7"
        />
      </svg>

      {/* ── HUD Card: angular bracket frame ────────────────────── */}
      <div className="absolute" style={{
        left: cardX, top: cardY, width: HUD_W,
        transition: 'left 80ms linear, top 80ms linear',
      }}>
        {/* Outer frame with clipped corner (top-left) */}
        <div style={{
          position: 'relative',
          background: 'rgba(0, 6, 14, 0.82)',
          backdropFilter: 'blur(18px)',
          border: `1px solid ${moodColor}40`,
          borderRadius: '2px',
          clipPath: onRight
            ? 'polygon(0 0, 100% 0, 100% 100%, 0 100%)'
            : 'polygon(12px 0, 100% 0, 100% 100%, 0 100%, 0 12px)',
          boxShadow: `
            0 0 30px ${moodColor}15,
            0 0 1px ${moodColor}60,
            inset 0 0 40px rgba(0,0,0,0.4)
          `,
          padding: '10px 12px 8px',
        }}>
          {/* Corner brackets — top-left and bottom-right */}
          <svg className="absolute top-0 left-0" width="20" height="20" style={{ overflow: 'visible' }}>
            <polyline points="0,12 0,0 12,0" fill="none" stroke={moodColor} strokeWidth="1.5" opacity="0.8" />
          </svg>
          <svg className="absolute bottom-0 right-0" width="20" height="20" style={{ overflow: 'visible' }}>
            <polyline points="20,8 20,20 8,20" fill="none" stroke={moodColor} strokeWidth="1.5" opacity="0.8" />
          </svg>
          {/* Top-right corner bracket */}
          <svg className="absolute top-0 right-0" width="20" height="20" style={{ overflow: 'visible' }}>
            <polyline points="8,0 20,0 20,12" fill="none" stroke={moodColor} strokeWidth="1" opacity="0.4" />
          </svg>
          {/* Bottom-left corner bracket */}
          <svg className="absolute bottom-0 left-0" width="20" height="20" style={{ overflow: 'visible' }}>
            <polyline points="0,8 0,20 12,20" fill="none" stroke={moodColor} strokeWidth="1" opacity="0.4" />
          </svg>

          {/* Header row: status dot + region label + code */}
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <div className="relative">
                <div className="w-2 h-2 rounded-full" style={{
                  background: moodColor,
                  boxShadow: `0 0 8px ${moodColor}, 0 0 3px ${moodColor}`,
                }} />
                <div className="absolute inset-0 w-2 h-2 rounded-full animate-ping" style={{
                  background: moodColor, opacity: 0.3,
                }} />
              </div>
              <span className="font-mono text-[10px] font-bold tracking-[1px]" style={{ color: moodColor }}>
                {region.label}
              </span>
            </div>
            <span className="font-mono text-[8px] tracking-[0.5px]" style={{ color: moodColor, opacity: 0.6 }}>
              {region.code}
            </span>
          </div>

          {/* Sublabel */}
          <p className="font-mono text-[8px] text-[#4a7a8a] tracking-[0.3px] leading-tight mb-1.5 pl-4">
            {region.sublabel}
          </p>

          {/* Scanning separator line */}
          <div className="relative h-px w-full mb-1.5 overflow-hidden" style={{ background: `${moodColor}20` }}>
            <div className="absolute h-full" style={{
              width: '40%',
              background: `linear-gradient(90deg, transparent, ${moodColor}80, transparent)`,
              animation: 'hudScan 2s linear infinite',
            }} />
          </div>

          {/* EEG band micro-readouts + timestamp */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {[
                { k: 'α', v: eegBands?.alpha },
                { k: 'β', v: eegBands?.beta },
                { k: 'θ', v: eegBands?.theta },
              ].map(({ k, v }) => (
                <span key={k} className="font-mono text-[8px] tracking-[0.3px]" style={{ color: '#3a6a7a' }}>
                  {k} {((v ?? 0.5) * 100).toFixed(0)}%
                </span>
              ))}
            </div>
            <span className="font-mono text-[7px] tracking-[0.5px]" style={{ color: moodColor, opacity: 0.4 }}>
              {ts}
            </span>
          </div>
        </div>
      </div>

      {/* ── Inline keyframe for scanning line ─────────────────── */}
      <style>{`
        @keyframes hudScan {
          0%   { left: -40%; }
          100% { left: 100%; }
        }
      `}</style>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ══════════════════════════════════════════════════════════════════
   Renders the R3F glTF brain with automatic dual-axis rotation and
   HUD-style callout overlays. No view tabs — auto-rotation covers
   all orientations based on the active mood region.

   Props:
     brain    — { activeRegion, neuralActivity, dominantFreq }
     mood     — { current, confidence }
     eegBands — { alpha, beta, theta, delta, gamma }
   ══════════════════════════════════════════════════════════════════ */
export default function BrainViewer({ brain, mood, eegBands }) {
  const containerRef  = useRef(null);
  const controlsRef   = useRef(null);
  const brainGroupRef = useRef(null);

  const [size,     setSize]     = useState({ w: 900, h: 600 });
  const [hotspot,  setHotspot]  = useState({ x: 0, y: 0, visible: false });
  const [settled,  setSettled]  = useState(false);  // true once rotation finishes

  const moodKey    = mood?.current    || 'Neutral';
  const moodColor  = MOOD_COLOR[moodKey]  || '#00f0ff';
  const regionData = MOOD_REGION[moodKey] || MOOD_REGION.Neutral;
  const confidence = mood?.confidence ?? 0;

  /* ── Compute target quaternion for dual-axis rotation ────────
     Uses quaternion so the brain rotates on both Y (horizontal)
     and X (vertical) simultaneously — e.g. Prefrontal (top-front)
     tilts down + rotates, Amygdala (left-below) spins left + up. */
  const targetQuat = useMemo(
    () => computeTargetQuat(regionData.pt),
    [regionData]
  );

  // Reset settled flag when mood changes
  useEffect(() => { setSettled(false); }, [moodKey]);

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

  /* ── Projection callback (called every frame by BrainModel) ── */
  const handleProject = useCallback((x, y, visible) => {
    setHotspot(prev => {
      if (Math.abs(prev.x - x) < 1 && Math.abs(prev.y - y) < 1 && prev.visible === visible) return prev;
      return { x, y, visible };
    });
  }, []);

  /* ── Rotation settled callback ────────────────────────────── */
  const handleSettled = useCallback(() => { setSettled(true); }, []);

  return (
    <div ref={containerRef} className="flex-1 relative min-w-0 border-x border-panel-border overflow-hidden"
      style={{ background: '#000408' }}>

      {/* ── Dark futuristic grid background ────────────────── */}
      <div className="absolute inset-0 pointer-events-none z-0"
        style={{
          backgroundImage:
            'linear-gradient(rgba(0,240,255,0.03) 1px, transparent 1px),' +
            'linear-gradient(90deg, rgba(0,240,255,0.03) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }} />

      {/* ── R3F Canvas ─────────────────────────────────────── */}
      <Canvas
        camera={{ position: [DEFAULT_CAM.x, DEFAULT_CAM.y, DEFAULT_CAM.z], fov: 45 }}
        className="absolute inset-0 z-[1]"
        style={{ width: '100%', height: '100%' }}
        gl={{ alpha: true, antialias: true }}
        onCreated={({ gl }) => { gl.setClearColor(0x000000, 0); }}
      >
        <Suspense fallback={null}>
          <ambientLight intensity={0.4} />
          <pointLight position={[5, 5, 5]}    intensity={0.9} color="#00f0ff" />
          <pointLight position={[-5, -3, -5]} intensity={0.4} color="#0040ff" />
          <directionalLight position={[0, 5, 3]} intensity={0.3} color="#ffffff" />

          <BrainModel
            groupRef={brainGroupRef}
            targetQuat={targetQuat}
            moodKey={moodKey}
            eegBands={eegBands}
            regionPt={regionData.pt}
            onProject={handleProject}
            onSettled={handleSettled}
          />
          <HoloRings />

          <OrbitControls
            ref={controlsRef}
            enablePan={false}
            enableZoom={true}
            minDistance={2.5}
            maxDistance={8}
            enableDamping
            dampingFactor={0.05}
          />
          <CameraSpringBack controlsRef={controlsRef} />
        </Suspense>
      </Canvas>

      {/* ── Radial vignette ─────────────────────────────────── */}
      <div className="absolute inset-0 pointer-events-none z-[2]"
        style={{ background: 'radial-gradient(ellipse at center, transparent 40%, rgba(0,2,5,0.80) 100%)' }} />

      {/* ── HTML overlays ──────────────────────────────────────── */}
      <div className="absolute inset-0 pointer-events-none select-none z-10">

        {/* Top-center: scan sequence tag */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2">
          <div className="glass-panel rounded-md px-4 py-1.5 border border-cyan-glow/20">
            <span className="font-mono text-[10px] text-cyan-glow tracking-[2px] uppercase">
              NEURAL_SCAN: ACTIVE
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

        {/* HUD callout — appears only for non-Neutral moods after rotation settles */}
        {hotspot.visible && moodKey !== 'Neutral' && (
          <HudCallout
            hotspot={hotspot} region={regionData} moodColor={moodColor}
            eegBands={eegBands} W={size.w} H={size.h} moodKey={moodKey}
            show={settled}
          />
        )}

        {/* Neutral: minimal centered resting-state indicator */}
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
        <div className="absolute bottom-5 left-4">
          <div className="glass-panel rounded-lg px-3 py-2 border-l-2"
            style={{ borderLeftColor: moodColor + '55' }}>
            <p className="font-mono text-[9px] tracking-[1.5px] text-[#3a6a7a] uppercase mb-0.5">Active Region</p>
            <p className="font-mono text-[12px] font-semibold text-cyan-glow">
              {brain?.activeRegion ?? '--'}
            </p>
          </div>
        </div>

        {/* Bottom-right: neural activity card */}
        <div className="absolute bottom-5 right-4">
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
    </div>
  );
}

// ── Preload the glTF so it's cached before mount ─────────────────
useGLTF.preload(GLTF_PATH);
