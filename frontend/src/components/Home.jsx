import { useState, useEffect, useCallback } from 'react';
import clsx from 'clsx';

/* ═══════════════════════════════════════════════════════════════
   Home — Intermediate dashboard after login, before live session.
   40/60 split: Past Sessions | User Details + Start Session
   ═══════════════════════════════════════════════════════════════ */

const API_BASE = 'http://127.0.0.1:7860';

const MOOD_EMOJI = {
  Relaxed: '🟢',
  Neutral: '🔵',
  Anxious: '🔴',
  Stressed: '🟠',
  Unknown: '⚪',
};

const MOOD_COLOR = {
  Relaxed: '#00ff88',
  Neutral: '#00f0ff',
  Anxious: '#ff3355',
  Unknown: '#4a7a8a',
};

export default function Home({ userId, userName, onLogout, onStartSession }) {
  const [sessions, setSessions] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Pre-flight state
  const [checking, setChecking] = useState(false);
  const [hwResult, setHwResult] = useState(null); // null | 'live' | 'simulated'
  const [showWarning, setShowWarning] = useState(false);

  // Fetch profile + sessions on mount
  useEffect(() => {
    if (!userId) return;
    Promise.all([
      fetch(`${API_BASE}/api/profile/${userId}`).then((r) => r.json()),
      fetch(`${API_BASE}/api/sessions/${userId}`).then((r) => r.json()),
    ])
      .then(([prof, sess]) => {
        if (prof.status === 'ok') setProfile(prof);
        if (sess.status === 'ok') setSessions(sess.sessions || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [userId]);

  // ── Hardware pre-flight check ──────────────────────────────
  const handleStartClick = useCallback(async () => {
    setChecking(true);
    setHwResult(null);
    setShowWarning(false);
    try {
      const res = await fetch(`${API_BASE}/api/status`);
      const data = await res.json();
      if (data.is_live) {
        setHwResult('live');
        // Brief green flash then proceed
        setTimeout(() => onStartSession(), 1200);
      } else {
        setHwResult('simulated');
        setShowWarning(true);
      }
    } catch {
      // Backend unreachable — treat as simulated
      setHwResult('simulated');
      setShowWarning(true);
    } finally {
      setChecking(false);
    }
  }, [onStartSession]);

  const displayName = profile?.name || userName || 'User';
  const age = profile?.age || '—';
  const gender = profile?.gender || '—';

  return (
    <div className="h-screen flex flex-col overflow-hidden relative">
      {/* ── Top bar ─────────────────────────────────────────── */}
      <header className="h-12 shrink-0 flex items-center justify-between px-6
                          border-b border-panel-border bg-[rgba(0,6,12,0.85)] backdrop-blur-md z-30 select-none
                          animate-slide-down">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[15px] font-bold tracking-[3px] text-cyan-glow glow-text">
            BRAIN<span className="text-[rgba(0,240,255,0.4)]">//</span>AWARE
          </span>
          <span className="font-mono text-[9px] tracking-[1.5px] text-[#2a5a6a] ml-1 hidden sm:inline">
            HOME DASHBOARD
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] tracking-[1px] text-[#5a8a9a] uppercase">
            {displayName}
          </span>
          <button
            onClick={onLogout}
            className="font-mono text-[18px] font-bold tracking-[1px] text-[#ff3355] opacity-60
                       hover:opacity-100 border border-[rgba(255,51,85,0.2)] rounded px-2.5 py-1
                       hover:bg-[rgba(255,51,85,0.08)] transition-all duration-200 press-effect"
          >
            LOGOUT
          </button>
        </div>
      </header>

      {/* ── Main content: 40 / 60 split ─────────────────────── */}
      <div className="flex-1 flex min-h-0 p-4 gap-4">

        {/* ══ Left: Past Sessions (40%) ══════════════════════ */}
        <aside className="w-[40%] shrink-0 flex flex-col gap-3 overflow-hidden animate-slide-up">
          <div className="flex items-center justify-between">
            <p className="section-label">Past Sessions</p>
            <span className="font-mono text-[9px] text-[#3a6a7a]">
              {sessions.length} total
            </span>
          </div>

          <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1">
            {loading && (
              <p className="font-mono text-[10px] text-[#3a6a7a] text-center py-8">Loading...</p>
            )}
            {!loading && sessions.length === 0 && (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center">
                  <p className="font-mono text-[28px] mb-2 opacity-30">🧠</p>
                  <p className="font-mono text-[11px] text-[#3a6a7a]">No past sessions yet</p>
                  <p className="font-mono text-[9px] text-[#2a5060] mt-1">Start your first session to begin</p>
                </div>
              </div>
            )}
            {sessions.map((s, idx) => {
              const stateColor = MOOD_COLOR[s.dominant_state] || MOOD_COLOR.Unknown;
              return (
                <div
                  key={s.session_id}
                  className="glass-panel glow-border-hover rounded-xl p-3.5 transition-all duration-200
                             stagger-item press-effect"
                  style={{ '--i': idx }}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono text-[10px] text-[#6a9aaa]">
                      {s.created
                        ? new Date(s.created).toLocaleDateString('en-US', {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : s.session_id}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px]">{MOOD_EMOJI[s.dominant_state] || '⚪'}</span>
                      <span
                        className="font-mono text-[9px] font-bold tracking-[0.5px]"
                        style={{ color: stateColor }}
                      >
                        {s.dominant_state}
                      </span>
                    </div>
                  </div>
                  {s.preview && (
                    <p className="font-mono text-[10px] text-[#5a8a9a] truncate mb-1">{s.preview}</p>
                  )}
                  <span className="font-mono text-[8px] text-[#2a5060]">
                    {s.message_count} message{s.message_count !== 1 ? 's' : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </aside>

        {/* ══ Right (60%): User Details + Start Session ══════ */}
        <main className="flex-1 flex flex-col gap-4 min-h-0">

          {/* ── User Details Card ──────────────────────────── */}
          <section className="glass-panel glow-border-hover rounded-2xl p-6 stagger-item" style={{ '--i': 0 }}>
            <p className="section-label mb-4">User Profile</p>
            <div className="grid grid-cols-3 gap-4">
              <div className="flex flex-col">
                <span className="font-mono text-[8px] tracking-[1.5px] text-[#3a6a7a] uppercase mb-1">
                  Name
                </span>
                <span className="font-mono text-[16px] font-bold text-cyan-glow tracking-wide">
                  {displayName}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-mono text-[8px] tracking-[1.5px] text-[#3a6a7a] uppercase mb-1">
                  Age
                </span>
                <span className="font-mono text-[16px] font-bold text-[#d0e8f0]">
                  {age}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-mono text-[8px] tracking-[1.5px] text-[#3a6a7a] uppercase mb-1">
                  Gender
                </span>
                <span className="font-mono text-[16px] font-bold text-[#d0e8f0]">
                  {gender}
                </span>
              </div>
            </div>

            {/* Session stats row */}
            <div className="grid grid-cols-3 gap-4 mt-5 pt-4 border-t border-[rgba(0,240,255,0.06)]">
              <div className="flex flex-col items-center glass-panel rounded-lg p-3">
                <span className="font-mono text-[8px] tracking-[1.5px] text-[#3a6a7a] uppercase">
                  Sessions
                </span>
                <span className="font-mono text-[22px] font-bold text-cyan-glow mt-1">
                  {sessions.length}
                </span>
              </div>
              <div className="flex flex-col items-center glass-panel rounded-lg p-3">
                <span className="font-mono text-[8px] tracking-[1.5px] text-[#3a6a7a] uppercase">
                  Total Messages
                </span>
                <span className="font-mono text-[22px] font-bold text-[#00ff88] mt-1">
                  {sessions.reduce((a, s) => a + (s.message_count || 0), 0)}
                </span>
              </div>
              <div className="flex flex-col items-center glass-panel rounded-lg p-3">
                <span className="font-mono text-[8px] tracking-[1.5px] text-[#3a6a7a] uppercase">
                  Most Frequent
                </span>
                <span className="font-mono text-[14px] font-bold text-[#d0e8f0] mt-1">
                  {(() => {
                    if (sessions.length === 0) return '—';
                    const counts = {};
                    sessions.forEach((s) => {
                      const st = s.dominant_state || 'Unknown';
                      counts[st] = (counts[st] || 0) + 1;
                    });
                    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
                  })()}
                </span>
              </div>
            </div>
          </section>

          {/* ── Start Session Area ─────────────────────────── */}
          <section className="flex-1 flex flex-col items-center justify-center gap-5 glass-panel glow-border-hover rounded-2xl p-8 relative stagger-item" style={{ '--i': 2 }}>

            {/* Title */}
            <div className="text-center mb-2">
              <p className="font-mono text-[10px] tracking-[3px] text-[#3a6a7a] uppercase mb-2">
                Neural Interface
              </p>
              <h2 className="font-mono text-[20px] font-bold tracking-[2px] text-cyan-glow glow-text">
                BRAIN SCANNING SESSION
              </h2>
              <p className="font-mono text-[10px] text-[#4a7a8a] mt-2 max-w-[400px]">
                Start a live session to monitor your brainwaves, get AI-powered insights,
                and chat with the BrainAware companion.
              </p>
            </div>

            {/* ── Hardware result messages ──────────────────── */}
            {hwResult === 'live' && (
              <div className="w-full max-w-[460px] rounded-xl p-4 border
                              bg-[rgba(0,255,136,0.06)] border-[rgba(0,255,136,0.25)]
                              animate-[fadeIn_0.3s_ease]">
                <div className="flex items-center gap-3">
                  <span className="w-3 h-3 rounded-full bg-[#00ff88] shadow-[0_0_10px_#00ff88] animate-pulse" />
                  <div>
                    <p className="font-mono text-[12px] font-bold text-[#00ff88] tracking-[1px]">
                      HARDWARE DETECTED
                    </p>
                    <p className="font-mono text-[9px] text-[#4a9a6a] mt-0.5">
                      Arduino live hardware connected. Starting session...
                    </p>
                  </div>
                </div>
              </div>
            )}

            {showWarning && (
              <div className="w-full max-w-[460px] rounded-xl p-4 border
                              bg-[rgba(255,51,85,0.06)] border-[rgba(255,51,85,0.25)]
                              animate-[fadeIn_0.3s_ease]">
                <div className="flex items-start gap-3">
                  <span className="w-3 h-3 mt-0.5 rounded-full bg-[#ff3355] shadow-[0_0_10px_#ff3355] shrink-0" />
                  <div className="flex-1">
                    <p className="font-mono text-[12px] font-bold text-[#ff3355] tracking-[1px]">
                      HARDWARE NOT CONNECTED
                    </p>
                    <p className="font-mono text-[10px] text-[#9a5a6a] mt-1 leading-relaxed">
                      The EEG hardware was not detected. Would you like to continue
                      with simulated brainwave data?
                    </p>
                    <button
                      onClick={() => {
                        setShowWarning(false);
                        onStartSession();
                      }}
                      className="mt-3 px-5 py-2 rounded-lg font-mono text-[10px] font-bold tracking-[1.5px] uppercase
                                 bg-[rgba(255,51,85,0.1)] text-[#ff8899]
                                 border border-[rgba(255,51,85,0.3)]
                                 hover:bg-[rgba(255,51,85,0.18)] hover:text-[#ffaabb]
                                 transition-all duration-200"
                    >
                      Continue with Simulated Data →
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── Big Start Button ─────────────────────────── */}
            {!hwResult && (
              <button
                onClick={handleStartClick}
                disabled={checking}
                className={clsx(
                  'group relative px-10 py-4 rounded-2xl font-mono text-[14px] font-bold tracking-[3px] uppercase',
                  'bg-[rgba(0,240,255,0.08)] text-cyan-glow',
                  'border-2 border-[rgba(0,240,255,0.25)]',
                  'hover:bg-[rgba(0,240,255,0.15)] hover:border-[rgba(0,240,255,0.5)]',
                  'hover:shadow-[0_0_40px_rgba(0,240,255,0.12),0_0_80px_rgba(0,240,255,0.06)]',
                  'disabled:opacity-50 disabled:cursor-wait',
                  'transition-all duration-300 glow-breathe press-effect',
                )}
              >
                {/* Animated ring */}
                <span className="absolute inset-0 rounded-2xl border-2 border-[rgba(0,240,255,0.1)]
                                 group-hover:border-[rgba(0,240,255,0.2)]
                                 animate-pulse-slow pointer-events-none" />
                {checking ? (
                  <span className="flex items-center gap-3">
                    <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="10" stroke="rgba(0,240,255,0.2)" strokeWidth="3" />
                      <path d="M12 2a10 10 0 0 1 10 10" stroke="#00f0ff" strokeWidth="3"
                            strokeLinecap="round" />
                    </svg>
                    CHECKING HARDWARE...
                  </span>
                ) : (
                  'START NEW SESSION'
                )}
              </button>
            )}
          </section>
        </main>
      </div>

      {/* Inline keyframes */}
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
