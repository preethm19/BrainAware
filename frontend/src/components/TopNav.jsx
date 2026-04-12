import clsx from 'clsx';

const TABS = [
  { key: 'MONITOR', shortcut: ''},
 // { key: 'HISTORY', shortcut: 'F2' },
  { key: 'AI CHAT', shortcut: ''},
];

export default function TopNav({ activeTab, onTabChange, latency, online, userName, onGoHome }) {
  return (
    <header className="h-11 flex items-center justify-between px-4 border-b border-panel-border bg-[rgba(0,6,12,0.85)] backdrop-blur-md z-30 shrink-0 select-none animate-slide-down">
      {/* Left — HOME button + Logo */}
      <div className="flex items-center gap-3">
        <button
          onClick={onGoHome}
          className="font-mono text-[15px] font-bold tracking-[1.5px] text-[#5a8a9a]
                     border border-[rgba(0,240,255,0.12)] rounded px-2.5 py-1
                     hover:text-cyan-glow hover:border-[rgba(0,240,255,0.3)]
                     hover:bg-[rgba(0,240,255,0.06)] transition-all duration-300 press-effect
                     flex items-center gap-1.5"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
          HOME
        </button>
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
              'font-mono text-[11px] font-semibold tracking-[1.5px] px-3 py-1 rounded transition-all duration-300',
              activeTab === tab.key
                ? 'text-cyan-glow bg-[rgba(0,240,255,0.08)] border border-[rgba(0,240,255,0.15)] shadow-[0_0_12px_rgba(0,240,255,0.06)]'
                : 'text-[#3a6a7a] hover:text-[#5a8a9a] border border-transparent hover:border-[rgba(0,240,255,0.06)]',
            )}
          >
            {tab.key}
            <span className="ml-1 text-[8px] opacity-50">[{tab.shortcut}]</span>
          </button>
        ))}
      </nav>

      {/* Right — status + user name */}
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

        {/* User name (no logout — it's on the Home page now) */}
        {userName && (
          <span className="font-mono text-[10px] tracking-[1px] text-[#5a8a9a] uppercase ml-2">
            {userName}
          </span>
        )}
      </div>
    </header>
  );
}
