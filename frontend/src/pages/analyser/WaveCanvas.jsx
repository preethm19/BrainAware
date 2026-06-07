import { useEffect, useRef } from 'react'
import {
  BUFFER_SIZE,
  getBufferFill,
  getBuffers,
} from '../../hooks/useEEGStream.js'

/**
 * Single EEG channel — sweep-line oscilloscope renderer.
 *
 * Renders like a serial plotter / EEG strip chart:
 *   • Always draws the most recent window of samples across the full width.
 *   • Latest sample sits at the right edge; older samples scroll left.
 *   • 2.0 s visible window (500 samples @ 250 Hz).
 *   • Fast auto-scale (EMA α=0.3) adapts quickly to amplitude changes.
 *   • Time grid marks every 100 ms, subtle amplitude guides at ±50%.
 *   • Default channel height 120 px for better waveform detail.
 *
 * Falls back to a scrolling composite waveform when no ring-buffer data
 * is available (bandKey not set or buffer too empty).
 */

const DPR = typeof window !== 'undefined'
  ? Math.max(1, Math.min(2, window.devicePixelRatio || 1))
  : 1

// 2.0 s window @ 250 Hz — matches a typical serial plotter feel.
const VISIBLE_SAMPLES = 500
const SAMPLE_RATE = 250

export default function WaveCanvas({
  label,
  labelHz,
  waveFn,
  amplitude = 0.7,
  stroke = '#1a1a1a',
  strokeWidth = 1.5,
  height = 120,
  isLast = false,
  bandFreq = 10,
  bandKey,
}) {
  const canvasRef = useRef(null)
  const smoothMaxRef = useRef(1)
  const smoothAmpRef = useRef(amplitude)
  const spikeRef = useRef(0)
  const phaseRef = useRef(Math.random() * Math.PI * 2)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')

    function resize() {
      const cssW = canvas.clientWidth
      const cssH = canvas.clientHeight
      if (cssW === 0 || cssH === 0) return
      canvas.width = Math.floor(cssW * DPR)
      canvas.height = Math.floor(cssH * DPR)
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0)
    }

    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    let rafId = 0

    function tick() {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w === 0 || h === 0) {
        rafId = requestAnimationFrame(tick)
        return
      }
      const mid = h / 2
      const maxAmpPx = h / 2 - 8
      const pxPerSample = w / VISIBLE_SAMPLES

      ctx.clearRect(0, 0, w, h)

      // ── Grid marks ──────────────────────────────────────────────────
      // Amplitude guides at center, ±50%
      ctx.strokeStyle = 'rgba(168, 152, 128, 0.08)'
      ctx.lineWidth = 0.5
      for (const frac of [0, 0.5, -0.5]) {
        ctx.beginPath()
        ctx.moveTo(0, mid - frac * maxAmpPx)
        ctx.lineTo(w, mid - frac * maxAmpPx)
        ctx.stroke()
      }

      // Time grid — one mark per 100 ms (25 samples)
      ctx.strokeStyle = 'rgba(168, 152, 128, 0.10)'
      ctx.lineWidth = 0.5
      const samplesPerGrid = Math.round(SAMPLE_RATE * 0.1) // 25
      for (let s = samplesPerGrid; s < VISIBLE_SAMPLES; s += samplesPerGrid) {
        const gx = s * pxPerSample
        ctx.beginPath()
        ctx.moveTo(gx, 0)
        ctx.lineTo(gx, h)
        ctx.stroke()
      }

      // ── Data rendering ──────────────────────────────────────────────
      const fill = bandKey ? getBufferFill() : 0
      const buf = fill > 50 ? getBuffers()?.[bandKey] : null

      if (buf) {
        /* ── SERIAL-PLOTTER STYLE ────────────────────────────────── */

        const available = Math.min(fill, VISIBLE_SAMPLES)
        if (available < 2) {
          rafId = requestAnimationFrame(tick)
          return
        }

        // Fast auto-scale (EMA α = 0.3) — scan the ring buffer tail.
        let frameMax = 1e-6
        const scanStart = BUFFER_SIZE - available
        for (let i = scanStart; i < BUFFER_SIZE; i++) {
          const a = Math.abs(buf[i])
          if (a > frameMax) frameMax = a
        }
        smoothMaxRef.current += (frameMax - smoothMaxRef.current) * 0.3
        const scale = (maxAmpPx * 0.82) / Math.max(smoothMaxRef.current, 1e-6)

        // Draw the waveform, scaling uniformly with current auto-scale.
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.strokeStyle = stroke
        ctx.lineWidth = strokeWidth

        ctx.beginPath()
        const start = BUFFER_SIZE - available
        for (let i = 0; i < available; i++) {
          const x = (i / (available - 1)) * w
          const y = mid - buf[start + i] * scale
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()

      } else {
        /* ── FALLBACK: composite waveform with harmonics + noise ─── */
        smoothAmpRef.current += (amplitude - smoothAmpRef.current) * 0.04
        const amp = smoothAmpRef.current

        const now = performance.now() / 1000
        const phase = phaseRef.current + now * 2.5
        const f = bandFreq

        if (Math.random() < 0.008) spikeRef.current = (Math.random() - 0.5) * 1.5
        spikeRef.current *= 0.92
        const spike = spikeRef.current

        ctx.beginPath()
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.strokeStyle = stroke
        ctx.lineWidth = strokeWidth

        for (let x = 0; x <= w; x += 1) {
          const t = x / w
          let y = 0
          y += Math.sin(2 * Math.PI * f * t * 0.18 + phase)
          y += 0.35 * Math.sin(2 * Math.PI * f * 1.7 * t * 0.18 + phase * 1.4)
          y += 0.20 * Math.sin(2 * Math.PI * f * 0.4 * t * 0.18 + phase * 0.6)
          y += 0.12 * Math.sin(2 * Math.PI * 47.3 * t * 0.18 + phase * 2.3)
          y += 0.18 * (Math.random() - 0.5)
          y += spike * Math.exp(-((t - 0.5) ** 2) * 80)
          y *= amp

          const py = mid + y * maxAmpPx * 0.78
          if (x === 0) ctx.moveTo(x, py)
          else ctx.lineTo(x, py)
        }
        ctx.stroke()
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
    }
  }, [waveFn, amplitude, stroke, strokeWidth, bandKey, bandFreq])

  return (
    <div
      className="flex items-stretch"
      style={{
        backgroundColor: '#faf7f2',
        borderBottom: isLast ? 'none' : '1px solid #d4c9b8',
      }}
    >
      <div
        className="flex flex-col justify-center"
        style={{
          width: 80,
          flexShrink: 0,
          padding: '0 12px',
          fontFamily: '"DM Mono", monospace',
          color: '#a89880',
          borderRight: '1px solid #d4c9b8',
        }}
      >
        <div style={{ fontSize: '0.75rem', color: '#1a1a1a', letterSpacing: '0.05em' }}>
          {label}
        </div>
        <div style={{ fontSize: '0.65rem', marginTop: 2 }}>{labelHz}</div>
      </div>
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: `${height}px`,
          display: 'block',
        }}
      />
    </div>
  )
}
