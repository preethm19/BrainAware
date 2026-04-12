import { useState, useCallback } from 'react';
import useLiveData from './hooks/useLiveData';
import TopNav from './components/TopNav';
import LeftSidebar from './components/LeftSidebar';
import BrainViewer from './components/BrainViewer';
import ChatWindow from './components/ChatWindow';
import ScanLines from './components/ScanLines';
import Login from './components/Login';
import Signup from './components/Signup';
import Home from './components/Home';

const API_BASE = 'http://127.0.0.1:7860';

export default function App() {
  const data = useLiveData();
  const [activeTab, setActiveTab] = useState('MONITOR');

  // ── Auth state ────────────────────────────────────────────
  const [userId, setUserId] = useState(() => localStorage.getItem('ba_user_id') || '');
  const [userName, setUserName] = useState(() => localStorage.getItem('ba_user_name') || '');
  const [authView, setAuthView] = useState('login'); // 'login' | 'signup'

  // ── View state: 'HOME' | 'SESSION' (login is handled by userId check) ──
  const [currentView, setCurrentView] = useState('HOME');

  // ── Session state ─────────────────────────────────────────
  const [sessionId, setSessionId] = useState('');

  const chatOpen = activeTab === 'AI CHAT';

  const handleAuth = useCallback((uid, name) => {
    setUserId(uid);
    setUserName(name);
    setCurrentView('HOME');
  }, []);

  const handleLogout = useCallback(() => {
    // End current session if active
    if (userId && sessionId) {
      fetch(`${API_BASE}/api/sessions/end`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, session_id: sessionId }),
      }).catch(() => {});
    }
    localStorage.removeItem('ba_user_id');
    localStorage.removeItem('ba_user_name');
    setUserId('');
    setUserName('');
    setSessionId('');
    setCurrentView('HOME');
  }, [userId, sessionId]);

  const handleNewSession = useCallback(async () => {
    // End previous session if exists
    if (userId && sessionId) {
      await fetch(`${API_BASE}/api/sessions/end`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, session_id: sessionId }),
      }).catch(() => {});
    }
    // Start new session
    try {
      const res = await fetch(`${API_BASE}/api/sessions/new`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId }),
      });
      const d = await res.json();
      if (d.status === 'ok') {
        setSessionId(d.session_id);
      }
    } catch (err) {
      console.error('Failed to create session:', err);
    }
  }, [userId, sessionId]);

  const handleStartSession = useCallback(async () => {
    await handleNewSession();
    // Also fire the backend session/start to ensure the EEG stream is running
    fetch(`${API_BASE}/api/session/start`, { method: 'POST' }).catch(() => {});
    setActiveTab('MONITOR');
    setCurrentView('SESSION');
  }, [handleNewSession]);

  const handleGoHome = useCallback(() => {
    // End current session gracefully
    if (userId && sessionId) {
      fetch(`${API_BASE}/api/sessions/end`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, session_id: sessionId }),
      }).catch(() => {});
    }
    setSessionId('');
    setActiveTab('MONITOR');
    setCurrentView('HOME');
  }, [userId, sessionId]);

  // ── Resolve which top-level view key to use for transitions ──
  const viewKey = !userId ? `auth-${authView}` : currentView;

  // ── If not authenticated, show login/signup ───────────────
  if (!userId) {
    return (
      <div key={viewKey} className="h-screen flex flex-col overflow-hidden relative page-transition">
        <ScanLines />
        <div key={authView} className="auth-transition flex-1 flex flex-col">
          {authView === 'login' ? (
            <Login onLogin={handleAuth} onSwitchToSignup={() => setAuthView('signup')} />
          ) : (
            <Signup onSignup={handleAuth} onSwitchToLogin={() => setAuthView('login')} />
          )}
        </div>
      </div>
    );
  }

  // ── HOME view ─────────────────────────────────────────────
  if (currentView === 'HOME') {
    return (
      <div key={viewKey} className="h-screen flex flex-col overflow-hidden relative page-transition">
        <ScanLines />
        <Home
          userId={userId}
          userName={userName}
          onLogout={handleLogout}
          onStartSession={handleStartSession}
        />
      </div>
    );
  }

  // ── SESSION view (existing 65:35 dashboard) ───────────────
  return (
    <div key={viewKey} className="h-screen flex flex-col overflow-hidden relative page-transition">
      {/* ── Top navigation ──────────────────────────────────── */}
      <TopNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        latency={data.latency}
        online={data.online}
        userName={userName}
        onGoHome={handleGoHome}
      />

      {/* ── Main content ────────────────────────────────────── */}
      <div className="flex-1 flex min-h-0">
        {/* Left sidebar — subject, vitals, detected state, system status */}
        <LeftSidebar
          subject={data.subject}
          hemo={data.hemo}
          systemStatus={data.systemStatus}
          mood={data.mood}
          manualMode={data.manualMode}
          setManualMode={data.setManualMode}
          manualBands={data.manualBands}
          setManualBands={data.setManualBands}
          eegBands={data.eegBands}
          userId={userId}
          onNewSession={handleNewSession}
          sessionId={sessionId}
          setSessionId={setSessionId}
          onOpenChat={() => setActiveTab('AI CHAT')}
        />

        {/* Center — 3D brain viewer (fills remaining space) */}
        <BrainViewer brain={data.brain} mood={data.mood} eegBands={data.eegBands} />
      </div>

      {/* ── Chat window (full-screen with robot companion) ─── */}
      <ChatWindow
        open={chatOpen}
        onClose={() => setActiveTab('MONITOR')}
        mood={data.mood}
        userId={userId}
        sessionId={sessionId}
        onNewSession={handleNewSession}
      />

      {/* ── Scan-line overlay ───────────────────────────────── */}
      <ScanLines />
    </div>
  );
}
