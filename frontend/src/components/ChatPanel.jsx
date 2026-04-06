import { useState, useRef, useEffect } from 'react';
import clsx from 'clsx';

/* ═══════════════════════════════════════════════════════════════
   ChatPanel — Glassmorphic AI companion slide-in panel
   ═══════════════════════════════════════════════════════════════ */

const MOOD_COLOR = {
  Relaxed: '#00ff88',
  Neutral: '#00f0ff',
  Stressed: '#ffaa00',
  Anxious: '#ff3355',
};

const WELCOME = {
  role: 'assistant',
  content:
    'Welcome to BrainAware. I am your neural health companion. I can see your real-time EEG data and will adapt our conversation to your current cognitive state. How are you feeling?',
};

const MOCK_REPLIES = [
  "Based on your current EEG patterns, I notice elevated beta activity in the frontal region. This often correlates with focused attention. Let's explore what's on your mind.",
  "Your alpha waves are showing a nice rhythm — that's typically a sign of relaxed alertness. It's a good state for reflective conversation. What would you like to discuss?",
  "I'm detecting some increased theta activity. This can indicate creative thinking or mild mental fatigue. Would you like to try a brief mindfulness exercise?",
  "Your neural patterns suggest you're in a calm, centered state. This is a great time to work through any thoughts or concerns you might have.",
  "I notice a shift in your EEG signature — there's slightly elevated gamma activity, which often accompanies heightened awareness. Everything okay?",
];

export default function ChatPanel({ open, onClose, mood }) {
  const [messages, setMessages] = useState([WELCOME]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef(null);

  const moodColor = MOOD_COLOR[mood?.current] || '#00f0ff';

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, typing]);

  function handleSend() {
    const text = input.trim();
    if (!text || typing) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setTyping(true);

    // Simulated reply
    setTimeout(() => {
      const reply = MOCK_REPLIES[Math.floor(Math.random() * MOCK_REPLIES.length)];
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
      setTyping(false);
    }, 1200 + Math.random() * 800);
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <>
      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-40 transition-opacity duration-300"
          onClick={onClose}
        />
      )}

      {/* Panel */}
      <div
        className={clsx(
          'fixed top-0 right-0 h-full w-[400px] max-w-[90vw] z-50 flex flex-col',
          'bg-[rgba(0,8,16,0.92)] backdrop-blur-xl border-l border-[rgba(0,240,255,0.08)]',
          'transition-all duration-350',
          open ? 'chat-panel-active' : 'chat-panel-exit pointer-events-none',
        )}
        style={{ transitionTimingFunction: 'cubic-bezier(0.16,1,0.3,1)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[rgba(0,240,255,0.06)]">
          <div className="flex items-center gap-2.5">
            <div
              className="w-2 h-2 rounded-full animate-pulse-slow"
              style={{ background: moodColor, boxShadow: `0 0 6px ${moodColor}` }}
            />
            <span className="font-mono text-[11px] font-bold tracking-[2px] text-cyan-glow">
              AI COMPANION
            </span>
          </div>
          <button
            onClick={onClose}
            className="font-mono text-[9px] tracking-[1px] text-[#3a6a7a] hover:text-cyan-glow
                       border border-[rgba(0,240,255,0.1)] hover:border-[rgba(0,240,255,0.25)]
                       px-2 py-0.5 rounded transition-all duration-200"
          >
            ESC
          </button>
        </div>

        {/* Mood badge */}
        <div className="px-4 py-2 border-b border-[rgba(0,240,255,0.04)]">
          <div className="flex items-center gap-3">
            <span className="font-mono text-[8px] tracking-[1.5px] text-[#2a5060] uppercase">
              Current State
            </span>
            <span
              className="font-mono text-[10px] font-bold tracking-[1.5px] uppercase"
              style={{ color: moodColor }}
            >
              {mood?.current || 'Unknown'}
            </span>
            <span className="font-mono text-[9px] text-[#2a5060]">
              {mood?.confidence ? `${(mood.confidence * 100).toFixed(0)}%` : ''}
            </span>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-3">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={clsx(
                'max-w-[88%] rounded-lg px-3.5 py-2.5 animate-fade-in',
                msg.role === 'user'
                  ? 'self-end bg-[rgba(0,240,255,0.06)] border border-[rgba(0,240,255,0.1)] rounded-br-sm'
                  : 'self-start bg-[rgba(0,255,136,0.03)] border border-[rgba(0,255,136,0.06)] rounded-bl-sm',
              )}
            >
              <p className="font-sans text-[12px] leading-relaxed text-[#b0d0e0]">
                {msg.content}
              </p>
            </div>
          ))}

          {typing && (
            <div className="self-start bg-[rgba(0,255,136,0.03)] border border-[rgba(0,255,136,0.06)]
                            rounded-lg rounded-bl-sm px-4 py-3 animate-fade-in">
              <div className="flex gap-1.5">
                {[0, 1, 2].map((d) => (
                  <span
                    key={d}
                    className="w-1.5 h-1.5 rounded-full bg-[#3a7a8a]"
                    style={{
                      animation: `pulse 1.2s ease-in-out ${d * 0.2}s infinite`,
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          <div ref={scrollRef} />
        </div>

        {/* Input */}
        <div className="px-4 py-3 border-t border-[rgba(0,240,255,0.06)]">
          <div className="flex gap-2">
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
              className="flex-1 bg-[rgba(0,240,255,0.03)] border border-[rgba(0,240,255,0.08)]
                         rounded-lg px-3 py-2 font-sans text-[12px] text-[#b0d0e0]
                         placeholder-[#2a5060] focus:outline-none focus:border-[rgba(0,240,255,0.2)]
                         resize-none transition-colors duration-200"
            />
            <button
              onClick={handleSend}
              disabled={typing || !input.trim()}
              className={clsx(
                'font-mono text-[9px] font-bold tracking-[1.5px] px-4 rounded-lg border transition-all duration-200',
                typing || !input.trim()
                  ? 'text-[#1a3a4a] border-[rgba(0,240,255,0.04)] cursor-not-allowed'
                  : 'text-cyan-glow border-[rgba(0,240,255,0.2)] hover:bg-[rgba(0,240,255,0.06)] hover:shadow-[0_0_8px_rgba(0,240,255,0.1)]',
              )}
            >
              SEND
            </button>
          </div>
          <p className="font-mono text-[7px] text-[#1a3a4a] text-center mt-2 tracking-wider">
            BRAINAWARE AI COMPANION — EDUCATIONAL USE ONLY
          </p>
        </div>
      </div>
    </>
  );
}
