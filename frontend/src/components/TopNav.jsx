import clsx from 'clsx';

const TABS = [
  { key: 'MONITOR', shortcut: 'F1' },
  { key: 'HISTORY', shortcut: 'F2' },
  { key: 'LABS', shortcut: 'F3' },
  { key: 'PLAN', shortcut: 'F4' },
];

export default function TopNav({ activeTab, onTabChange, latency, online, onChatToggle, chatOpen, onEegToggle, eegOpen }) {
  return (
    <header className="h-11 flex items-center justify-between px-4 border-b border-panel-border bg-[rgba(0,6,12,0.85)] backdrop-blur-md z-30 shrink-0 select-none">
      {/* Logo */}
      <div className="flex items-center gap-2">
        <span className="font-mono text-[15px] font-bold tracking-[3px] text-cyan-glow glow-text">
          BRAIN<span className="text-[rgba(0,240,255,0.4)]">//</span>AWARE
        </span>
        <span className="font-mono text-[9px] tracking-[1.5px] text-[#2a5a6a] ml-1 hidden sm:inline">
          NEURAL MONITORING SYS v2.6
        </span>
      </div>

      {/* Center tabs */}
      <nav className="flex items-center gap-1">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => onTabChange(tab.key)}
            className={clsx(
              'font-mono text-[11px] font-semibold tracking-[1.5px] px-3 py-1 rounded transition-all duration-200',
              activeTab === tab.key
                ? 'text-cyan-glow bg-[rgba(0,240,255,0.08)] border border-[rgba(0,240,255,0.15)]'
                : 'text-[#3a6a7a] hover:text-[#5a8a9a] border border-transparent hover:border-[rgba(0,240,255,0.06)]',
            )}
          >
            {tab.key}
            <span className="ml-1 text-[8px] opacity-50">[{tab.shortcut}]</span>
          </button>
        ))}
      </nav>

      {/* Right — status + toggle buttons */}
      <div className="flex items-center gap-3">
        {/* Connection status */}
        <div className="flex items-center gap-2 font-mono text-[10px] tracking-wider">
          <span className={clsx('w-[5px] h-[5px] rounded-full', online ? 'bg-[#00ff88] shadow-[0_0_6px_#00ff88]' : 'bg-red-500')}>
          </span>
          <span className="text-[#3a6a7a]">
            {online ? 'ONLINE' : 'OFFLINE'}
            <span className="text-[#2a5060] ml-1">::</span>
            <span className="text-[#4a8a9a] ml-1">{latency}ms</span>
          </span>
        </div>

        {/* EEG toggle */}
        <button
          onClick={onEegToggle}
          className={clsx(
            'font-mono text-[9px] font-bold tracking-[1.5px] px-3 py-1 rounded border transition-all duration-300',
            eegOpen
              ? 'text-[#000] bg-[#E040FB] border-[#E040FB] shadow-[0_0_12px_rgba(224,64,251,0.3)]'
              : 'text-[#E040FB] border-[rgba(224,64,251,0.25)] hover:bg-[rgba(224,64,251,0.08)] hover:shadow-[0_0_8px_rgba(224,64,251,0.1)]',
          )}
        >
          {eegOpen ? 'CLOSE EEG' : 'EEG BANDS'}
        </button>

        {/* Chat toggle */}
        <button
          onClick={onChatToggle}
          className={clsx(
            'font-mono text-[9px] font-bold tracking-[1.5px] px-3 py-1 rounded border transition-all duration-300',
            chatOpen
              ? 'text-[#000] bg-cyan-glow border-cyan-glow shadow-[0_0_12px_rgba(0,240,255,0.3)]'
              : 'text-cyan-glow border-[rgba(0,240,255,0.2)] hover:bg-[rgba(0,240,255,0.06)] hover:shadow-[0_0_8px_rgba(0,240,255,0.1)]',
          )}
        >
          {chatOpen ? 'CLOSE CHAT' : 'AI CHAT'}
        </button>
      </div>
    </header>
  );
}
