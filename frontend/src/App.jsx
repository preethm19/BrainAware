import { useState } from 'react';
import useLiveData from './hooks/useLiveData';
import TopNav from './components/TopNav';
import LeftSidebar from './components/LeftSidebar';
import BrainViewer from './components/BrainViewer';
import EEGWaveforms from './components/EEGWaveforms';
import ChatPanel from './components/ChatPanel';
import ScanLines from './components/ScanLines';

export default function App() {
  const data = useLiveData();
  const [chatOpen, setChatOpen] = useState(false);
  const [eegOpen, setEegOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('MONITOR');

  return (
    <div className="h-screen flex flex-col overflow-hidden relative">
      {/* ── Top navigation ──────────────────────────────────── */}
      <TopNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        latency={data.latency}
        online={data.online}
        onChatToggle={() => setChatOpen((o) => !o)}
        chatOpen={chatOpen}
        onEegToggle={() => setEegOpen((o) => !o)}
        eegOpen={eegOpen}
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
        />

        {/* Center — 3D brain viewer (fills remaining space) */}
        <BrainViewer brain={data.brain} mood={data.mood} eegBands={data.eegBands} />
      </div>

      {/* ── EEG overlay ─────────────────────────────────────── */}
      <EEGWaveforms open={eegOpen} onClose={() => setEegOpen(false)} eegBands={data.eegBands} />

      {/* ── Chat overlay ────────────────────────────────────── */}
      <ChatPanel open={chatOpen} onClose={() => setChatOpen(false)} mood={data.mood} />

      {/* ── Scan-line overlay ───────────────────────────────── */}
      <ScanLines />
    </div>
  );
}
