import { useState, useRef, useEffect } from 'react';
import clsx from 'clsx';

/* ═══════════════════════════════════════════════════════════════
   ChatPanel — Glassmorphic AI companion slide-in panel
   Calls the FastAPI backend at /api/chat for real Groq LLM replies.
   ═══════════════════════════════════════════════════════════════ */

const API_BASE = 'http://127.0.0.1:7860';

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

export default function ChatPanel({ open, onClose, mood }) {
  const [messages, setMessages] = useState([WELCOME]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef(null);

  const moodColor = MOOD_COLOR[mood?.current] || '#00f0ff';

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, typing]);

  async function handleSend() {
    const text = input.trim();
    if (!text || typing) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setTyping(true);

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      });

      if (!res.ok) throw new Error(`Server error: ${res.status}`);

      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.reply },
      ]);
    } catch (err) {
      console.error('Chat API error:', err);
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
          className="fixed inset-0 bg-black/60 z-40 transition-opacity duration-300 backdrop-blur-sm"
          onClick={onClose}
        />
      )}

      {/* Panel */}
      <div
        className={clsx(
          'fixed inset-12 md:inset-20 z-50 flex flex-col rounded-2xl overflow-hidden',
          'bg-[rgba(0,8,16,0.94)] backdrop-blur-2xl border border-[rgba(0,240,255,0.15)]',
          'shadow-[0_0_80px_rgba(0,240,255,0.1)]',
          'transition-all duration-350',
          open ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none',
        )}
        style={{ transitionTimingFunction: 'cubic-bezier(0.16,1,0.3,1)' }}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-[rgba(0,240,255,0.08)] bg-[rgba(0,240,255,0.02)]">
          <div className="flex items-center gap-3">
            <div
              className="w-2.5 h-2.5 rounded-full animate-pulse-slow"
              style={{ background: moodColor, boxShadow: `0 0 8px ${moodColor}` }}
            />
            <span className="font-mono text-[14px] font-bold tracking-[2px] text-cyan-glow uppercase">
              AI CLINICAL COMPANION
            </span>
            <div className="flex items-center gap-2 ml-4 px-3 py-1 rounded bg-[rgba(0,0,0,0.3)] border border-[rgba(255,255,255,0.05)]">
              <span className="font-mono text-[9px] tracking-[1.5px] text-[#4a7a8a] uppercase">
                Patient State:
              </span>
              <span
                className="font-mono text-[11px] font-bold tracking-[1.5px] uppercase"
                style={{ color: moodColor }}
              >
                {mood?.current || 'Unknown'}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="font-mono text-[11px] font-bold tracking-[1.5px] text-[#5a8a9a] hover:text-cyan-glow
                       border border-[rgba(0,240,255,0.15)] hover:border-cyan-glow hover:bg-[rgba(0,240,255,0.08)]
                       px-4 py-1.5 rounded transition-all duration-200"
          >
            CLOSE
          </button>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6 scroll-smooth">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={clsx(
                'max-w-[75%] rounded-2xl px-5 py-4 animate-fade-in shadow-sm',
                msg.role === 'user'
                  ? 'self-end bg-[rgba(0,240,255,0.08)] border border-[rgba(0,240,255,0.15)] rounded-br-sm'
                  : 'self-start bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.08)] rounded-bl-sm',
              )}
            >
              <p className="font-sans text-[15px] leading-relaxed text-[#d0e0e8] tracking-wide" style={{ whiteSpace: 'pre-wrap' }}>
                {msg.content}
              </p>
            </div>
          ))}
          {typing && (
            <div className="self-start max-w-[75%] bg-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.05)] rounded-2xl rounded-bl-sm px-5 py-4">
              <div className="flex items-center gap-2 h-5">
                <div className="w-1.5 h-1.5 rounded-full bg-[#5a8a9a] animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-1.5 h-1.5 rounded-full bg-[#5a8a9a] animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-1.5 h-1.5 rounded-full bg-[#5a8a9a] animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          )}
          <div ref={scrollRef} className="h-4" />
        </div>

        {/* Modern Input Area */}
        <div className="shrink-0 p-6 bg-[rgba(0,4,8,0.6)] border-t border-[rgba(0,240,255,0.08)]">
          <div className="max-w-4xl mx-auto relative group">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about the patient's neurological state..."
              disabled={typing}
              className="w-full bg-[rgba(0,16,24,0.8)] text-[#d0e0e8] font-sans text-[15px] 
                         border border-[rgba(0,240,255,0.2)] rounded-xl py-4 pl-5 pr-14
                         focus:outline-none focus:border-cyan-glow focus:ring-1 focus:ring-cyan-glow/50
                         placeholder-[#4a7a8a] transition-all duration-200"
            />
            <button
              onClick={handleSend}
              disabled={typing || !input.trim()}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-lg
                         text-cyan-glow hover:bg-[rgba(0,240,255,0.1)] 
                         disabled:opacity-40 disabled:hover:bg-transparent
                         transition-all duration-200"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
            </button>
          </div>
          <div className="text-center mt-3">
            <p className="font-mono text-[9px] text-[#3a6a7a] tracking-[1px]">
              AI models can make mistakes. Verify clinical findings.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
