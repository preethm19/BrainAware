import { useState } from 'react';

const API_BASE = 'http://127.0.0.1:7860';

export default function Login({ onLogin, onSwitchToSignup }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!username.trim() || !password.trim()) return;
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (data.status === 'ok') {
        localStorage.setItem('ba_user_id', data.user_id);
        localStorage.setItem('ba_user_name', data.name);
        onLogin(data.user_id, data.name);
      } else {
        setError(data.detail || 'Login failed');
      }
    } catch {
      setError('Cannot reach server. Is the backend running?');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="h-screen flex items-center justify-center relative">
      <div className="glass-panel glow-border-hover rounded-2xl p-8 w-[400px] max-w-[90vw]
                      border border-[rgba(0,240,255,0.12)]
                      shadow-[0_0_80px_rgba(0,240,255,0.06)]
                      animate-scale-in">
        {/* Logo */}
        <div className="text-center mb-8 stagger-item" style={{ '--i': 0 }}>
          <h1 className="font-mono text-[22px] font-bold tracking-[4px] text-cyan-glow glow-text">
            BRAIN<span className="text-[rgba(0,240,255,0.4)]">//</span>AWARE
          </h1>
          <p className="font-mono text-[9px] tracking-[2px] text-[#3a6a7a] mt-1 uppercase">
            Neural Health Companion
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="stagger-item" style={{ '--i': 1 }}>
            <label className="section-label block mb-1.5">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full bg-[rgba(0,14,22,0.8)] text-[#d0e0e8] font-sans text-[14px]
                         border border-[rgba(0,240,255,0.15)] rounded-lg py-3 px-4
                         focus:outline-none focus:border-[rgba(0,240,255,0.5)]
                         focus:shadow-[0_0_20px_rgba(0,240,255,0.08)]
                         placeholder-[#3a6a7a] transition-all duration-300"
              placeholder="Enter username"
            />
          </div>

          <div className="stagger-item" style={{ '--i': 2 }}>
            <label className="section-label block mb-1.5">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[rgba(0,14,22,0.8)] text-[#d0e0e8] font-sans text-[14px]
                         border border-[rgba(0,240,255,0.15)] rounded-lg py-3 px-4
                         focus:outline-none focus:border-[rgba(0,240,255,0.5)]
                         focus:shadow-[0_0_20px_rgba(0,240,255,0.08)]
                         placeholder-[#3a6a7a] transition-all duration-300"
              placeholder="Enter password"
            />
          </div>

          {error && (
            <p className="font-mono text-[11px] text-[#ff3355] text-center error-shake">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg font-mono text-[12px] font-bold tracking-[2px] uppercase
                       bg-[rgba(0,240,255,0.1)] text-cyan-glow
                       border border-[rgba(0,240,255,0.25)]
                       hover:bg-[rgba(0,240,255,0.18)] hover:shadow-[0_0_30px_rgba(0,240,255,0.1)]
                       disabled:opacity-50 transition-all duration-300 press-effect
                       stagger-item"
            style={{ '--i': 3 }}
          >
            {loading ? 'Connecting...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center mt-5 font-mono text-[10px] text-[#4a7a8a]">
          Don't have an account?{' '}
          <button
            onClick={onSwitchToSignup}
            className="text-cyan-glow hover:underline"
          >
            Create one
          </button>
        </p>
      </div>
    </div>
  );
}
