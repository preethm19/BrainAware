import { useState, useRef, useEffect, useCallback } from 'react';
import Spline from '@splinetool/react-spline';
import clsx from 'clsx';

/* ═══════════════════════════════════════════════════════════════
   ChatWindow — Premium full-screen AI chat with floating Spline
   robot companion that can be dragged freely over the chat area.
   ═══════════════════════════════════════════════════════════════ */

const API_BASE = 'http://127.0.0.1:7860';
const SPLINE_URL = 'https://prod.spline.design/c9laF154QXizDFWF/scene.splinecode';

const MOOD_COLOR = {
  Relaxed: '#00ff88',
  Neutral: '#00f0ff',
  Stressed: '#ffaa00',
  Anxious: '#ff3355',
};

const WELCOME = {
  role: 'assistant',
  content:
    'Hello! I\'m your BrainAware neural health companion. I can see your real-time EEG data and will adapt our conversation to your current cognitive state.\n\nHow are you feeling today?',
};

/* ══════════════════════════════════════════════════════════════
   FloatingRobot — Draggable Spline robot container
   ══════════════════════════════════════════════════════════════
   • Renders the Spline scene in a fixed-size container
   • The container is absolutely positioned and can be dragged
     via a small handle bar at the top
   • pointer-events on the Spline canvas are left enabled so the
     model responds to cursor; the surrounding wrapper uses
     pointer-events-none so clicks fall through to chat beneath
   • Attempts to clip the Spline watermark by using overflow:hidden
     and shifting the inner container down slightly
*/

function FloatingRobot({ parentRef }) {
  const ROBOT_W = 280;
  const ROBOT_H = 280;

  /* Default position: bottom-right of the chat body */
  const [pos, setPos] = useState({ x: -1, y: -1 });
  const dragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const [ready, setReady] = useState(false);

  /* Initialise position once parent is measured */
  useEffect(() => {
    if (!parentRef.current) return;
    const rect = parentRef.current.getBoundingClientRect();
    setPos({
      x: rect.width - ROBOT_W - 16,
      y: rect.height - ROBOT_H - 16,
    });
  }, [parentRef]);

  /* Drag handlers (handle bar only) */
  const onPointerDown = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    dragging.current = true;
    dragOffset.current = {
      x: e.clientX - pos.x,
      y: e.clientY - pos.y,
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  }, [pos]);

  const onPointerMove = useCallback((e) => {
    if (!dragging.current || !parentRef.current) return;
    const rect = parentRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(e.clientX - dragOffset.current.x, rect.width - ROBOT_W));
    const ny = Math.max(0, Math.min(e.clientY - dragOffset.current.y, rect.height - ROBOT_H));
    setPos({ x: nx, y: ny });
  }, [parentRef]);

  const onPointerUp = useCallback(() => {
    dragging.current = false;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
  }, [onPointerMove]);

  if (pos.x < 0) return null; // not yet positioned

  return (
    /* Outer wrapper: pointer-events-none so chat beneath is clickable */
    <div
      className="absolute z-20 pointer-events-none"
      style={{
        left: pos.x,
        top: pos.y,
        width: ROBOT_W,
        height: ROBOT_H,
      }}
    >
      {/* Drag handle bar — pointer-events restored here */}
      <div
        className="pointer-events-auto absolute top-0 left-0 right-0 h-6 cursor-grab active:cursor-grabbing z-30
                   flex items-center justify-center"
        onPointerDown={onPointerDown}
      >
        <div className="w-10 h-1 rounded-full bg-[rgba(0,240,255,0.25)]" />
      </div>

      {/* Spline model container — pointer-events restored for Spline interaction
          overflow:hidden clips the watermark that sits at the bottom */}
      <div
        className="pointer-events-auto w-full h-full rounded-2xl overflow-hidden"
        style={{ background: 'transparent' }}
      >
        <div
          style={{
            width: '120%',
            height: 'calc(100% + 60px)',   /* extend past container to push watermark out */
            marginBottom: '-60px',
          }}
        >
          <Spline
            scene={SPLINE_URL}
            onLoad={() => setReady(true)}
            style={{ width: '100%', height: '100%' }}
          />
        </div>
      </div>

      {/* Subtle label */}
      {ready && (
        <div className="pointer-events-none absolute -bottom-5 left-0 right-0 flex justify-center">
          <span className="font-mono text-[8px] tracking-[1.5px] text-[#2a5a6a] uppercase">
            Drag to move
          </span>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   ChatWindow — Main exported component
   ══════════════════════════════════════════════════════════════ */

export default function ChatWindow({ open, onClose, mood, userId, sessionId, onNewSession }) {
  const [messages, setMessages] = useState([WELCOME]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const bodyRef = useRef(null);  // ref for the chat body area (robot positioning)

  const moodColor = MOOD_COLOR[mood?.current] || '#00f0ff';

  /* Auto-scroll on new messages */
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, typing]);

  /* ── Global keydown: auto-focus input when typing anywhere ── */
  useEffect(() => {
    if (!open) return;
    function handleGlobalKey(e) {
      /* Ignore modifier-only or navigation keys */
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (['Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      if (inputRef.current && document.activeElement !== inputRef.current) {
        inputRef.current.focus();
      }
    }
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [open]);

  /* Focus input when opening */
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 200);
  }, [open]);

  /* ── Send message to backend ─────────────────────────────── */
  async function sendMessage(text) {
    if (!text.trim() || typing) return;
    const msg = text.trim();
    setInput('');
    setHasInteracted(true);
    setMessages((prev) => [...prev, { role: 'user', content: msg }]);
    setTyping(true);

    // Auto-create session if needed
    if (userId && !sessionId) {
      await onNewSession();
    }

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, user_id: userId || '', session_id: sessionId || '' }),
      });
      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      const data = await res.json();
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            'I\'m having trouble connecting right now. Please make sure the backend is running (python scripts/run_app.py) and try again.',
        },
      ]);
    } finally {
      setTyping(false);
    }
  }

  async function handleSend() {
    await sendMessage(input);
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  if (!open) return null;

  return (
    <>
      {/* ── Backdrop ───────────────────────────────────────── */}
      <div
        className="fixed inset-0 bg-black/70 z-[60] backdrop-blur-sm"
        onClick={onClose}
      />

      {/* ── Chat window ────────────────────────────────────── */}
      <div
        className="fixed inset-4 md:inset-6 z-[70] flex flex-col rounded-2xl overflow-hidden
                   bg-[rgba(0,6,12,0.96)] backdrop-blur-2xl
                   border border-[rgba(0,240,255,0.12)]
                   shadow-[0_0_100px_rgba(0,240,255,0.08),0_0_40px_rgba(0,0,0,0.5)]
                   animate-chat-in"
      >
        {/* ── Header ───────────────────────────────────────── */}
        <div className="shrink-0 flex items-center justify-between px-6 py-3.5
                        border-b border-[rgba(0,240,255,0.08)]
                        bg-[rgba(0,240,255,0.015)]">
          <div className="flex items-center gap-3">
            {/* Pulsing mood indicator */}
            <div className="relative">
              <div
                className="w-2.5 h-2.5 rounded-full"
                style={{ background: moodColor, boxShadow: `0 0 10px ${moodColor}` }}
              />
              <div
                className="absolute inset-0 w-2.5 h-2.5 rounded-full animate-ping"
                style={{ background: moodColor, opacity: 0.25 }}
              />
            </div>
            <span className="font-mono text-[14px] font-bold tracking-[2.5px] text-cyan-glow uppercase">
              BrainAware AI
            </span>
            {/* Mood badge */}
            <div className="flex items-center gap-2 ml-3 px-3 py-1 rounded-full
                            bg-[rgba(0,0,0,0.3)] border border-[rgba(255,255,255,0.05)]">
              <span className="font-mono text-[8px] tracking-[1.5px] text-[#4a7a8a] uppercase">
                State
              </span>
              <span
                className="font-mono text-[10px] font-bold tracking-[1px] uppercase"
                style={{ color: moodColor }}
              >
                {mood?.current || 'Unknown'}
              </span>
              <span className="font-mono text-[9px] text-[#3a6a7a]">
                {mood?.confidence ? `${(mood.confidence * 100).toFixed(0)}%` : ''}
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="group flex items-center gap-2 font-mono text-[10px] font-bold tracking-[1.5px]
                       text-[#5a8a9a] hover:text-white
                       border border-[rgba(0,240,255,0.12)] hover:border-[rgba(255,255,255,0.25)]
                       hover:bg-[rgba(255,255,255,0.05)]
                       px-4 py-1.5 rounded-lg transition-all duration-300 press-effect"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            CLOSE
          </button>
        </div>

        {/* ── Body: Full-width chat with floating robot overlay ── */}
        <div ref={bodyRef} className="flex-1 flex flex-col min-h-0 relative">

          {/* ── Floating Spline robot (draggable, overlays chat) ── */}
          <FloatingRobot parentRef={bodyRef} />

          {/* ── Chat messages (full width) ──────────────────── */}
          <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-5 scroll-smooth">

              {/* ── Quick Actions (shown before first interaction) ── */}
              {!hasInteracted && messages.length <= 1 && (
                <div className="flex flex-wrap gap-3 justify-center my-4">
                  {[
                    { label: '😰 I feel overwhelmed', prompt: 'I feel overwhelmed right now. Can you help me?' },
                    { label: '🫁 Guide a breathing exercise', prompt: 'Can you guide me through a calming breathing exercise?' },
                    { label: '🧠 Read my brain state', prompt: 'What does my current brain state look like? How am I doing?' },
                  ].map((action, idx) => (
                    <button
                      key={action.label}
                      onClick={() => sendMessage(action.prompt)}
                      disabled={typing}
                      className="glass-panel glow-border-hover rounded-xl px-5 py-3.5
                                 font-mono text-[11px] tracking-[0.5px] text-[#a0d4e4]
                                 border border-[rgba(0,240,255,0.12)]
                                 hover:bg-[rgba(0,240,255,0.08)] hover:text-cyan-glow
                                 hover:shadow-[0_0_20px_rgba(0,240,255,0.06)]
                                 disabled:opacity-40 transition-all duration-300 cursor-pointer
                                 quick-action press-effect stagger-item"
                      style={{ '--i': idx }}
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              )}

              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={clsx(
                    'max-w-[80%] rounded-2xl px-5 py-4 shadow-sm',
                    msg.role === 'user'
                      ? 'self-end bg-[rgba(0,240,255,0.07)] border border-[rgba(0,240,255,0.15)] rounded-br-md msg-in-user'
                      : 'self-start bg-[rgba(255,255,255,0.025)] border border-[rgba(255,255,255,0.06)] rounded-bl-md msg-in-assistant',
                  )}
                >
                  {/* Sender label */}
                  <p className={clsx(
                    'font-mono text-[8px] tracking-[1.5px] uppercase mb-2',
                    msg.role === 'user' ? 'text-[#4aa0b0] text-right' : 'text-[#5a7a8a]',
                  )}>
                    {msg.role === 'user' ? 'YOU' : 'BRAINAWARE AI'}
                  </p>
                  <p className="font-sans text-[14px] leading-[1.7] text-[#c8dce4] tracking-wide"
                    style={{ whiteSpace: 'pre-wrap' }}>
                    {msg.content}
                  </p>
                </div>
              ))}

              {/* Typing indicator */}
              {typing && (
                <div className="self-start max-w-[80%] bg-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.05)]
                                rounded-2xl rounded-bl-md px-5 py-4 msg-in-assistant">
                  <p className="font-mono text-[8px] tracking-[1.5px] text-[#5a7a8a] uppercase mb-2">
                    BRAINAWARE AI
                  </p>
                  <div className="flex items-center gap-1.5 h-5">
                    <div className="w-2 h-2 rounded-full bg-cyan-glow/50 typing-dot" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 rounded-full bg-cyan-glow/50 typing-dot" style={{ animationDelay: '200ms' }} />
                    <div className="w-2 h-2 rounded-full bg-cyan-glow/50 typing-dot" style={{ animationDelay: '400ms' }} />
                  </div>
                </div>
              )}

              <div ref={scrollRef} className="h-2" />
            </div>

            {/* ── Input bar ─────────────────────────────────── */}
            <div className="shrink-0 px-6 py-5 bg-[rgba(0,2,6,0.5)] border-t border-[rgba(0,240,255,0.06)]">
              <div className="relative group">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type a message..."
                  disabled={typing}
                  className="w-full bg-[rgba(0,14,22,0.8)] text-[#d0e0e8] font-sans text-[14px]
                             border border-[rgba(0,240,255,0.15)]
                             rounded-xl py-4 pl-5 pr-14
                             focus:outline-none focus:border-[rgba(0,240,255,0.5)]
                             focus:shadow-[0_0_20px_rgba(0,240,255,0.08),0_0_40px_rgba(0,240,255,0.04)]
                             placeholder-[#3a6a7a] transition-all duration-300
                             disabled:opacity-60"
                />
                <button
                  onClick={handleSend}
                  disabled={typing || !input.trim()}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2.5 rounded-lg
                             bg-[rgba(0,240,255,0.08)] hover:bg-[rgba(0,240,255,0.18)]
                             text-cyan-glow disabled:opacity-30 disabled:hover:bg-transparent
                             transition-all duration-200 press-effect"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="22" y1="2" x2="11" y2="13" />
                    <polygon points="22 2 15 22 11 13 2 9 22 2" />
                  </svg>
                </button>
              </div>
              <p className="text-center mt-3 font-mono text-[8px] text-[#2a5a6a] tracking-[1px]">
                AI models can make mistakes. Always verify clinical findings.
              </p>
            </div>
        </div>
      </div>

      {/* ── Animation keyframes ─────────────────────────────── */}
      <style>{`
        @keyframes chatIn {
          from { opacity: 0; transform: scale(0.96) translateY(12px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
        .animate-chat-in {
          animation: chatIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>
    </>
  );
}
