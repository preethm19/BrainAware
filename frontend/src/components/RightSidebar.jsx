import { useRef, useEffect } from 'react';
import clsx from 'clsx';

/* ═══════════════════════════════════════════════════════════════
   RightSidebar — Orders, Neural Link, Sys Log, Prognosis
   ═══════════════════════════════════════════════════════════════ */

const ORDER_STATUS_STYLE = {
  active: 'bg-[rgba(0,255,136,0.10)] text-[#00ff88] border-[rgba(0,255,136,0.2)]',
  pending: 'bg-[rgba(255,170,0,0.10)] text-[#ffaa00] border-[rgba(255,170,0,0.2)]',
  scheduled: 'bg-[rgba(0,240,255,0.08)] text-[#4a8a9a] border-[rgba(0,240,255,0.15)]',
};

/* ── Neural Link live canvas chart ──────────────────────────── */

function NeuralLinkChart({ data }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const pad = 2;

    ctx.clearRect(0, 0, W, H);

    // Grid lines
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.04)';
    ctx.lineWidth = 0.5;
    for (let y = 0; y <= H; y += H / 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Data line
    if (data.length < 2) return;
    const step = (W - pad * 2) / (data.length - 1);

    ctx.beginPath();
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 1.2;
    ctx.lineJoin = 'round';

    data.forEach((v, i) => {
      const x = pad + i * step;
      const y = H - pad - v * (H - pad * 2);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Glow pass
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.25)';
    ctx.lineWidth = 3;
    ctx.filter = 'blur(3px)';
    ctx.beginPath();
    data.forEach((v, i) => {
      const x = pad + i * step;
      const y = H - pad - v * (H - pad * 2);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.filter = 'none';

    // End dot
    const lastX = pad + (data.length - 1) * step;
    const lastY = H - pad - data[data.length - 1] * (H - pad * 2);
    ctx.beginPath();
    ctx.arc(lastX, lastY, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#00f0ff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;
  }, [data]);

  return (
    <canvas
      ref={canvasRef}
      width={240}
      height={64}
      className="w-full h-[64px] rounded"
      style={{ imageRendering: 'auto' }}
    />
  );
}

/* ── Main export ────────────────────────────────────────────── */

export default function RightSidebar({ orders, neuralLinkData, sysLog, prognosis }) {
  const logEndRef = useRef(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sysLog.length]);

  const progColor =
    prognosis.score > 80 ? '#00ff88' : prognosis.score > 60 ? '#ffaa00' : '#ff3355';

  return (
    <aside className="w-[240px] shrink-0 border-l border-panel-border bg-[rgba(0,6,10,0.6)] overflow-y-auto flex flex-col gap-3 p-3">

      {/* ── Active Orders ──────────────────────────────────── */}
      <section>
        <p className="section-label mb-2">Active Orders</p>
        <div className="flex flex-col gap-1">
          {orders.map((o) => (
            <div
              key={o.id}
              className="glass-panel glow-border-hover rounded-md px-2.5 py-1.5 flex items-start justify-between"
            >
              <div>
                <p className="font-mono text-[9px] font-semibold text-[#8aaaba] tracking-wide leading-tight">
                  {o.label}
                </p>
                <p className="font-mono text-[8px] text-[#2a5060] mt-0.5">
                  {o.id} — {o.time}
                </p>
              </div>
              <span
                className={clsx(
                  'tag border shrink-0 mt-0.5',
                  ORDER_STATUS_STYLE[o.status] || ORDER_STATUS_STYLE.scheduled,
                )}
              >
                {o.status}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ── Neural Link ────────────────────────────────────── */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <p className="section-label">Neural Link</p>
          <span className="data-value text-[10px] font-semibold text-cyan-glow">
            {(neuralLinkData[neuralLinkData.length - 1] * 100).toFixed(0)}%
          </span>
        </div>
        <div className="glass-panel rounded-md p-2">
          <NeuralLinkChart data={neuralLinkData} />
        </div>
      </section>

      {/* ── Sys Log ────────────────────────────────────────── */}
      <section className="flex-1 min-h-0 flex flex-col">
        <p className="section-label mb-2">SYS_LOG</p>
        <div className="glass-panel rounded-md p-2 flex-1 min-h-0 overflow-y-auto max-h-[200px]">
          {sysLog.map((entry, i) => (
            <div
              key={i}
              className={clsx(
                'font-mono text-[8px] leading-relaxed py-0.5 border-b border-[rgba(0,240,255,0.03)] last:border-0',
                i >= sysLog.length - 2 ? 'animate-fade-in' : '',
              )}
            >
              <span className="text-[#2a6a7a] mr-1.5">{entry.ts}</span>
              <span className="text-[#5a8a9a]">{entry.msg}</span>
            </div>
          ))}
          <div ref={logEndRef} />
        </div>
      </section>

      {/* ── Prognosis AI ───────────────────────────────────── */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <p className="section-label">Prognosis AI</p>
          <span className="data-value text-[10px] font-bold" style={{ color: progColor }}>
            {prognosis.label}
          </span>
        </div>
        <div className="glass-panel rounded-md p-2">
          <div className="flex items-center justify-between mb-1">
            <span className="font-mono text-[8px] text-[#3a6a7a]">Stability Score</span>
            <span className="data-value text-[11px] font-bold" style={{ color: progColor }}>
              {prognosis.score}%
            </span>
          </div>
          <div className="h-[6px] rounded-full bg-[rgba(255,255,255,0.04)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700 ease-out"
              style={{ width: `${prognosis.score}%`, background: progColor }}
            />
          </div>
        </div>
      </section>
    </aside>
  );
}
