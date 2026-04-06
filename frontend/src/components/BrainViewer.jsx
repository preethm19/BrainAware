import { useRef, useMemo, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Line } from '@react-three/drei';
import * as THREE from 'three';
import clsx from 'clsx';

/* ═══════════════════════════════════════════════════════════════
   BrainViewer — 3D realistic brain model with mood-reactive glow
   ═══════════════════════════════════════════════════════════════
   High-detail procedural mesh with detailed gyri/sulci, 
   holographic transmission material, relevant region highlight,
   and view mode transitions (SAGITTAL, AXIAL, CORONAL).
*/

const MOOD_COLOR = {
  Relaxed: '#00ff88',
  Neutral: '#00f0ff',
  Stressed: '#ffaa00',
  Anxious: '#ff3355',
};

// Target regions to highlight based on mood
const REGION_TARGETS = {
  Relaxed: new THREE.Vector3(-0.4, -0.6, -0.3),  // Lower brain / parasympathetic
  Neutral: new THREE.Vector3(0.0, 0.0, 0.0),     // Center
  Stressed: new THREE.Vector3(0.6, 0.5, 0.6),    // Frontal cortex (stress response)
  Anxious: new THREE.Vector3(0.3, -0.3, 0.5),    // Amygdala area
};

/* ── Brain mesh — realistic high-detail procedural shape ──────── */

function BrainMesh({ mood, eegBands, viewMode }) {
  const groupRef = useRef();
  const solidRef = useRef();
  const glowRef = useRef();
  const wireframeRef = useRef();

  const color = MOOD_COLOR[mood] || '#00f0ff';

  // Procedural brain generation
  const geometry = useMemo(() => {
    // High detail for gyri/sulci realism
    const geo = new THREE.IcosahedronGeometry(1.1, 24);
    const pos = geo.attributes.position;
    
    // Quick sine noise for folds
    const noise = (x, y, z) => {
      let n = 0;
      n += 0.05 * Math.sin(12 * x) * Math.cos(10 * y);
      n += 0.02 * Math.sin(20 * z + x * 10) * Math.cos(25 * x);
      n += 0.015 * Math.sin(35 * x + y) * Math.cos(30 * z);
      return n;
    };

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      
      // Calculate spherical coordinates for base transformations
      const len = Math.sqrt(x * x + y * y + z * z);
      let nx = x / len, ny = y / len, nz = z / len;

      let r = 1.0;
      
      // 1. Overall Brain Bounding Shape
      // Elongate front-to-back (z axis)
      r *= 1.0 + 0.15 * nz * nz;
      // Flatten the bottom (y < 0) slightly
      if (ny < -0.1) r *= (1.0 + 0.4 * (ny + 0.1));
      // Temporal lobe wide bulges
      r *= 1.0 + 0.05 * nx * nx * (ny < 0 ? 1 : 0);

      // 2. Fissures
      // Longitudinal Fissure (splits left/right hemispheres)
      const fissureWeight = Math.max(0, 1.0 - Math.abs(nx) * 5.0);
      r -= 0.12 * Math.pow(fissureWeight, 2.0);
      
      // Sylvian Fissure (lateral sulcus separating frontal from temporal)
      const sylvian = Math.exp(-15.0 * (Math.pow(ny - 0.1 * nz, 2.0) + Math.pow(Math.abs(nx) - 0.7, 2.0)));
      r -= 0.04 * sylvian;

      // 3. Cortical Folds (Gyri and Sulci)
      // We scale the noise by the basic radius to keep it mapped to the surface
      r += noise(nx * 1.5, ny * 1.5, nz * 1.5) * (1.0 - fissureWeight * 0.5);

      // Cerebellum (bulge at bottom back)
      const cerebellum = Math.exp(-10.0 * (Math.pow(ny + 0.7, 2.0) + Math.pow(nz + 0.6, 2.0) + Math.pow(nx, 2.0)));
      r += 0.1 * cerebellum;

      pos.setXYZ(i, nx * r, ny * r * 1.1, nz * r * 1.2);
    }
    
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Update target glow region and colors smoothly
  useFrame((state, delta) => {
    if (!groupRef.current) return;

    // Slow rotation
    groupRef.current.rotation.y += delta * 0.1;
    // Slight breathing
    groupRef.current.scale.setScalar(1 + 0.003 * Math.sin(state.clock.elapsedTime));

    const targetColor = new THREE.Color(color);
    
    // Update solid interior brain
    if (solidRef.current) {
      solidRef.current.material.color.lerp(targetColor.clone().multiplyScalar(0.3), 0.02);
      solidRef.current.material.emissive.lerp(targetColor, 0.02);
    }
    
    // Update wireframe mesh overlays
    if (wireframeRef.current) {
      wireframeRef.current.material.color.lerp(targetColor, 0.02);
    }

    // Update active region glow position & intensity
    if (glowRef.current) {
      const targetPos = REGION_TARGETS[mood] || REGION_TARGETS.Neutral;
      glowRef.current.position.lerp(targetPos, 0.05);
      glowRef.current.material.color.lerp(targetColor, 0.05);
      
      // Pulse intensity based on EEG bands
      const intensity = eegBands ? (eegBands.alpha * 0.5 + eegBands.beta * 0.5) : 0.5;
      const alpha = 0.1 + 0.15 * Math.sin(state.clock.elapsedTime * 3) + intensity * 0.2;
      glowRef.current.material.opacity = THREE.MathUtils.lerp(glowRef.current.material.opacity, alpha, 0.1);
    }
  });

  return (
    <group ref={groupRef}>
      {/* 1. Core opaque deep material to give it volume */}
      <mesh geometry={geometry}>
        <meshPhongMaterial
          color="#00020a"
          transparent
          opacity={0.8}
          shininess={10}
          depthWrite={true}
        />
      </mesh>

      {/* 2. Holographic skin / translucent layer */}
      <mesh ref={solidRef} geometry={geometry}>
        <meshPhysicalMaterial
          color="#1a2a4a"
          emissive={color}
          emissiveIntensity={0.2}
          roughness={0.2}
          metalness={1.0}
          transparent
          opacity={0.35}
          transmission={0.4} // Glass-like
          thickness={0.5}
          envMapIntensity={2.0}
        />
      </mesh>

      {/* 3. Detailed outer wireframe for the "medical scan" grid look */}
      <mesh ref={wireframeRef} geometry={geometry} scale={1.01}>
        <meshBasicMaterial
          color={color}
          wireframe
          transparent
          opacity={0.06}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* 4. Active region glowing highlight sphere */}
      <mesh ref={glowRef} scale={0.4}>
        <sphereGeometry args={[1, 32, 32]} />
        <meshBasicMaterial 
          color={color} 
          transparent 
          opacity={0.2} 
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

/* ── Holographic grid lines and reference rings ───────────────── */

function HoloEnvironment() {
  const ref = useRef();
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y -= delta * 0.05;
  });

  return (
    <group ref={ref}>
      {/* Outer measurement ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={1.8}>
        <torusGeometry args={[1, 0.003, 16, 100]} />
        <meshBasicMaterial color="#00f0ff" transparent opacity={0.15} />
      </mesh>
      {/* Inner reference ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={1.5}>
        <torusGeometry args={[1, 0.001, 16, 100]} />
        <meshBasicMaterial color="#00f0ff" transparent opacity={0.05} />
      </mesh>
    </group>
  );
}

/* ── Camera controller for view tabs ──────────────────────────── */

function CameraHandler({ viewMode }) {
  const controlsRef = useRef();

  const getTargetPosition = () => {
    switch (viewMode) {
      case 'SAGITTAL': return new THREE.Vector3(4.8, 0, 0.1);    // Looking from side
      case 'CORONAL':  return new THREE.Vector3(0, 0, 4.8);      // Looking from front
      case 'AXIAL':    return new THREE.Vector3(0, 4.8, 0.1);    // Looking from top
      default:         return new THREE.Vector3(0, 4.8, 0.1);
    }
  };

  useFrame((state, delta) => {
    if (!controlsRef.current) return;
    
    // Smoothly animate camera to target
    const targetPos = getTargetPosition();
    state.camera.position.lerp(targetPos, delta * 3.0);
    
    // Keep camera looking at center
    state.camera.lookAt(0, 0, 0);
    controlsRef.current.target.lerp(new THREE.Vector3(0, 0, 0), delta * 3.0);
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      enableZoom={true}
      minDistance={2.5}
      maxDistance={8}
      // Damping allows manual override but lets it snap back when view tabs change
      enableDamping={true}
      dampingFactor={0.05}
    />
  );
}

/* ── Data overlay & Tabs (UI) ─────────────────────────────────── */

function DataOverlay({ brain, mood, viewMode, setViewMode }) {
  const moodColor = MOOD_COLOR[mood.current] || '#00f0ff';
  
  return (
    <div className="absolute inset-0 pointer-events-none select-none z-10 flex flex-col justify-between">
      
      {/* Top section: Scan sequence & Mood */}
      <div className="flex justify-center pt-6 relative">
        <div className="glass-panel px-4 py-1.5 border border-cyan-glow/20 rounded-md">
          <span className="font-mono text-[10px] text-cyan-glow tracking-[2px] uppercase">
            SCAN_SEQ: T2_{viewMode}_04
          </span>
        </div>

        {/* Mood indicator floating to the right */}
        <div className="absolute top-6 right-6">
          <div className="glass-panel rounded-full px-4 py-1.5 flex items-center gap-2 border"
               style={{ borderColor: moodColor + '30' }}>
            <span
              className="w-1.5 h-1.5 rounded-full animate-pulse"
              style={{ background: moodColor, boxShadow: `0 0 8px ${moodColor}` }}
            />
            <span className="font-mono text-[10px] font-bold tracking-[1.5px] uppercase" style={{ color: moodColor }}>
              {mood.current}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom section: View Tabs */}
      <div className="flex justify-center pb-6">
        <div className="flex border border-panel-border rounded bg-[rgba(0,10,20,0.6)] backdrop-blur px-1 py-1 gap-1 pointer-events-auto backdrop-saturate-150 shadow-[0_0_20px_rgba(0,240,255,0.05)]">
          {['SAGITTAL', 'AXIAL', 'CORONAL'].map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={clsx(
                'font-mono text-[10px] font-bold tracking-[2px] px-5 py-1.5 rounded transition-all duration-300',
                viewMode === mode
                  ? 'bg-cyan-glow text-[#000] shadow-[0_0_10px_rgba(0,240,255,0.4)]'
                  : 'text-[#4a8a9a] hover:text-cyan-glow hover:bg-[rgba(0,240,255,0.05)]'
              )}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Main export ────────────────────────────────────────────── */

export default function BrainViewer({ brain, mood, eegBands }) {
  const [viewMode, setViewMode] = useState('AXIAL'); // default top view

  return (
    <div className="flex-1 relative min-w-0 border-x border-panel-border bg-[rgba(0,4,8,0.4)] overflow-hidden">
      
      {/* 3D Canvas rendering large centered brain */}
      <div className="absolute inset-0 brain-canvas-wrap">
        <Canvas
          camera={{ position: [0, 4.8, 0.1], fov: 35 }}
          gl={{ alpha: true, antialias: true }}
          style={{ background: 'transparent' }}
        >
          <ambientLight intensity={0.6} />
          
          {/* Studio lighting for holographic material */}
          <directionalLight position={[5, 5, 5]} intensity={1.5} color="#ddefe0" />
          <directionalLight position={[-5, -5, -5]} intensity={0.5} color="#224488" />
          <pointLight position={[0, -2, 5]} intensity={1.0} color="#00ffcc" />

          {/* Render meshes */}
          <BrainMesh mood={mood.current} eegBands={eegBands} viewMode={viewMode} />
          <HoloEnvironment />
          
          {/* Smooth camera transitioning */}
          <CameraHandler viewMode={viewMode} />
        </Canvas>
      </div>

      {/* 2D UI Overlays */}
      <DataOverlay 
        brain={brain} 
        mood={mood} 
        viewMode={viewMode} 
        setViewMode={setViewMode} 
      />
      
      {/* Background radial gradient to give space depth */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(circle at center, transparent 30%, rgba(0,2,5,0.8) 100%)'
      }} />
    </div>
  );
}
