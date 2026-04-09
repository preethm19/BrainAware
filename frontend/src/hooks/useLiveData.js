import { useState, useEffect, useRef, useCallback } from 'react';

/* ═══════════════════════════════════════════════════════════════
   useLiveData — live BCI telemetry from the FastAPI backend
   ═══════════════════════════════════════════════════════════════
   Polls GET /api/mood every 2 s to get the real classifier output.
   Falls back to local simulation if the backend is unreachable.
   Supports manual mode where sliders override band values.
*/

const API_BASE = 'http://127.0.0.1:7860';

function rand(min, max) {
  return min + Math.random() * (max - min);
}
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}

const MOODS = ['Relaxed', 'Neutral', 'Stressed', 'Anxious'];

/* Mood → target band amplitudes (0-1) */
const MOOD_BAND_TARGETS = {
  Relaxed:  { gamma: 0.15, beta: 0.25, alpha: 0.85, theta: 0.45, delta: 0.30 },
  Neutral:  { gamma: 0.30, beta: 0.45, alpha: 0.50, theta: 0.35, delta: 0.25 },
  Stressed: { gamma: 0.60, beta: 0.80, alpha: 0.20, theta: 0.25, delta: 0.15 },
  Anxious:  { gamma: 0.70, beta: 0.75, alpha: 0.15, theta: 0.30, delta: 0.10 },
};

const MOOD_REGION = {
  Relaxed:  'Occipital Cortex',
  Neutral:  'Parietal Cortex',
  Stressed: 'Prefrontal Cortex',
  Anxious:  'Amygdala / Temporal',
};

const BAND_KEYS = ['gamma', 'beta', 'alpha', 'theta', 'delta'];
const LERP_SPEED = 0.08;

/* Derive dominant mood from band amplitudes */
function deriveMoodFromBands(bands) {
  let bestMood = 'Neutral';
  let bestDist = Infinity;
  for (const mood of MOODS) {
    const t = MOOD_BAND_TARGETS[mood];
    let dist = 0;
    for (const k of BAND_KEYS) {
      dist += (bands[k] - t[k]) ** 2;
    }
    if (dist < bestDist) {
      bestDist = dist;
      bestMood = mood;
    }
  }
  // Build probabilities inversely proportional to distance
  const dists = {};
  let total = 0;
  for (const mood of MOODS) {
    const t = MOOD_BAND_TARGETS[mood];
    let d = 0;
    for (const k of BAND_KEYS) d += (bands[k] - t[k]) ** 2;
    const inv = 1 / (d + 0.01);
    dists[mood] = inv;
    total += inv;
  }
  const probabilities = {};
  for (const mood of MOODS) probabilities[mood] = Math.round((dists[mood] / total) * 100) / 100;
  return { current: bestMood, confidence: probabilities[bestMood], probabilities };
}

export default function useLiveData() {
  const tickRef = useRef(0);

  const [manualMode, setManualMode] = useState(false);
  const [manualBands, setManualBands] = useState({ gamma: 0.30, beta: 0.45, alpha: 0.50, theta: 0.35, delta: 0.25 });

  // Backend mood — fetched from /api/mood every 2 s
  const backendMoodRef = useRef(null);

  const [data, setData] = useState(() => ({
    subject: {
      name: 'PATIENT, ALPHA',
      id: 'BA-2026-00421',
      allergy: true,
      fallRisk: false,
      age: 34,
      sex: 'M',
    },
    hemo: {
      hr: 72,
      bpSys: 118,
      bpDia: 76,
      spo2: 98,
    },
    systemStatus: {
      cns: { label: 'CNS Integrity', value: 94, status: 'normal' },
      renal: { label: 'Renal Func', value: 88, status: 'normal' },
      hepatic: { label: 'Hepatic Func', value: 91, status: 'normal' },
      respiratory: { label: 'Respiratory', value: 96, status: 'normal' },
    },
    brain: {
      activeRegion: 'Prefrontal Cortex',
      neuralActivity: 0.87,
      dominantFreq: '10.4 Hz (Alpha)',
    },
    eegBands: { gamma: 0.30, beta: 0.45, alpha: 0.50, theta: 0.35, delta: 0.25 },
    mood: {
      current: 'Neutral',
      confidence: 0.74,
      probabilities: { Relaxed: 0.18, Neutral: 0.52, Stressed: 0.20, Anxious: 0.10 },
    },
    latency: 14,
    online: true,
  }));

  const tick = useCallback(() => {
    tickRef.current += 1;
    const t = tickRef.current;

    setData((prev) => {
      // Hemodynamics — small fluctuations
      const hr = clamp(prev.hemo.hr + rand(-2, 2), 58, 105);
      const bpSys = clamp(prev.hemo.bpSys + rand(-2, 2), 100, 145);
      const bpDia = clamp(prev.hemo.bpDia + rand(-1, 1), 60, 95);
      const spo2 = clamp(prev.hemo.spo2 + rand(-0.4, 0.4), 94, 100);

      // EEG bands + mood
      let eegBands = { ...prev.eegBands };
      let mood = { ...prev.mood };

      if (manualMode) {
        // In manual mode, lerp toward manual slider values
        for (const k of BAND_KEYS) {
          eegBands[k] = lerp(prev.eegBands[k], manualBands[k], 0.15);
        }
        mood = deriveMoodFromBands(eegBands);
      } else {
        // Use backend mood if available, otherwise keep previous
        const bm = backendMoodRef.current;
        if (bm) {
          mood = {
            current: bm.mood,
            confidence: bm.confidence,
            probabilities: bm.probabilities,
          };
        } else if (t % 8 === 0) {
          // Fallback: local random transitions when backend is offline
          const newMood = pick(MOODS);
          const probs = {};
          let remaining = 1;
          MOODS.forEach((m, i) => {
            if (m === newMood) return;
            const p = i === MOODS.length - 1 ? remaining : rand(0.05, remaining * 0.5);
            probs[m] = Math.round(p * 100) / 100;
            remaining -= probs[m];
          });
          probs[newMood] = Math.round(Math.max(remaining, 0.3) * 100) / 100;
          mood = { current: newMood, confidence: rand(0.6, 0.97), probabilities: probs };
        }
        // Lerp bands toward mood targets with noise
        const targets = MOOD_BAND_TARGETS[mood.current] || MOOD_BAND_TARGETS.Neutral;
        for (const k of BAND_KEYS) {
          const target = targets[k] + rand(-0.05, 0.05);
          eegBands[k] = clamp(lerp(prev.eegBands[k], target, LERP_SPEED), 0.02, 0.98);
        }
      }

      // Neural activity from bands
      const neuralActivity = clamp((eegBands.gamma * 0.3 + eegBands.beta * 0.3 + eegBands.alpha * 0.2 + eegBands.theta * 0.1 + eegBands.delta * 0.1), 0.1, 0.99);
      // Dominant frequency from strongest band
      const bandFreqs = { gamma: '35 Hz (Gamma)', beta: '20 Hz (Beta)', alpha: '10 Hz (Alpha)', theta: '5.5 Hz (Theta)', delta: '2 Hz (Delta)' };
      const strongest = BAND_KEYS.reduce((a, b) => eegBands[a] > eegBands[b] ? a : b);
      const activeRegion = MOOD_REGION[mood.current] || 'Parietal Cortex';

      // System status — small drift
      const updateSys = (s) => {
        const v = clamp(s.value + rand(-1, 1), 60, 100);
        return { ...s, value: Math.round(v), status: v > 80 ? 'normal' : v > 60 ? 'warning' : 'critical' };
      };

      // Latency jitter
      const latency = clamp(Math.round(prev.latency + rand(-3, 3)), 4, 40);

      return {
        ...prev,
        hemo: { hr: Math.round(hr), bpSys: Math.round(bpSys), bpDia: Math.round(bpDia), spo2: Math.round(spo2 * 10) / 10 },
        mood,
        eegBands,
        brain: { activeRegion, neuralActivity: Math.round(neuralActivity * 100) / 100, dominantFreq: bandFreqs[strongest] },
        systemStatus: {
          cns: updateSys(prev.systemStatus.cns),
          renal: updateSys(prev.systemStatus.renal),
          hepatic: updateSys(prev.systemStatus.hepatic),
          respiratory: updateSys(prev.systemStatus.respiratory),
        },
        latency,
      };
    });
  }, [manualMode, manualBands]);

  // Poll backend for real mood data every 2 seconds
  useEffect(() => {
    let active = true;
    async function pollMood() {
      try {
        const res = await fetch(`${API_BASE}/api/mood`);
        if (!res.ok) return;
        const json = await res.json();
        if (json.mood && active) {
          backendMoodRef.current = json;
        }
      } catch {
        // Backend unreachable — fall back to local simulation
      }
    }
    pollMood();
    const id = setInterval(pollMood, 2000);
    return () => { active = false; clearInterval(id); };
  }, []);

  useEffect(() => {
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [tick]);

  return { ...data, manualMode, setManualMode, manualBands, setManualBands };
}
