import { useState } from 'react';

const API_BASE = 'http://127.0.0.1:7860';

export default function Signup({ onSignup, onSwitchToLogin }) {
  const [form, setForm] = useState({ username: '', password: '', name: '', age: '', gender: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function update(key, val) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const { username, password, name, age, gender } = form;
    if (!username.trim() || !password.trim() || !name.trim() || !age || !gender) {
      setError('All fields are required');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          password,
          name: name.trim(),
          age: parseInt(age, 10),
          gender,
        }),
      });
      const data = await res.json();
      if (data.status === 'ok') {
        localStorage.setItem('ba_user_id', data.user_id);
        localStorage.setItem('ba_user_name', name.trim());
        onSignup(data.user_id, name.trim());
      } else {
        setError(data.detail || 'Signup failed');
      }
    } catch {
      setError('Cannot reach server. Is the backend running?');
    } finally {
      setLoading(false);
    }
  }

  const inputCls = `w-full bg-[rgba(0,14,22,0.8)] text-[#d0e0e8] font-sans text-[14px]
    border border-[rgba(0,240,255,0.15)] rounded-lg py-3 px-4
    focus:outline-none focus:border-[rgba(0,240,255,0.5)]
    focus:shadow-[0_0_20px_rgba(0,240,255,0.08)]
    placeholder-[#3a6a7a] transition-all duration-300`;

  return (
    <div className="h-screen flex items-center justify-center relative">
      <div className="glass-panel glow-border-hover rounded-2xl p-8 w-[420px] max-w-[90vw]
                      border border-[rgba(0,240,255,0.12)]
                      shadow-[0_0_80px_rgba(0,240,255,0.06)]
                      animate-scale-in">
        {/* Logo */}
        <div className="text-center mb-6 stagger-item" style={{ '--i': 0 }}>
          <h1 className="font-mono text-[22px] font-bold tracking-[4px] text-cyan-glow glow-text">
            BRAIN<span className="text-[rgba(0,240,255,0.4)]">//</span>AWARE
          </h1>
          <p className="font-mono text-[9px] tracking-[2px] text-[#3a6a7a] mt-1 uppercase">
            Create Your Account
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div className="stagger-item" style={{ '--i': 1 }}>
            <label className="section-label block mb-1.5">Full Name</label>
            <input type="text" value={form.name} onChange={(e) => update('name', e.target.value)}
              className={inputCls} placeholder="Your name" />
          </div>

          <div className="grid grid-cols-2 gap-3 stagger-item" style={{ '--i': 2 }}>
            <div>
              <label className="section-label block mb-1.5">Age</label>
              <input type="number" min="1" max="120" value={form.age}
                onChange={(e) => update('age', e.target.value)}
                className={inputCls} placeholder="Age" />
            </div>
            <div>
              <label className="section-label block mb-1.5">Gender</label>
              <select value={form.gender} onChange={(e) => update('gender', e.target.value)}
                className={inputCls + ' cursor-pointer'}>
                <option value="" disabled>Select</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Non-binary">Non-binary</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="stagger-item" style={{ '--i': 3 }}>
            <label className="section-label block mb-1.5">Username</label>
            <input type="text" value={form.username} onChange={(e) => update('username', e.target.value)}
              className={inputCls} placeholder="Choose a username" />
          </div>

          <div className="stagger-item" style={{ '--i': 4 }}>
            <label className="section-label block mb-1.5">Password</label>
            <input type="password" value={form.password} onChange={(e) => update('password', e.target.value)}
              className={inputCls} placeholder="Choose a password" />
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
            style={{ '--i': 5 }}
          >
            {loading ? 'Creating...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center mt-5 font-mono text-[10px] text-[#4a7a8a]">
          Already have an account?{' '}
          <button onClick={onSwitchToLogin} className="text-cyan-glow hover:underline">
            Sign in
          </button>
        </p>
      </div>
    </div>
  );
}
