'use client';

import { useEffect, useState } from 'react';

export function SystemStatusBar() {
  const [iterationCount, setIterationCount] = useState(2847);
  const [uptime, setUptime] = useState(0);

  useEffect(() => {
    const iterInterval = setInterval(() => {
      setIterationCount((c) => c + 1);
    }, 3000 + Math.random() * 4000);

    const uptimeInterval = setInterval(() => {
      setUptime((u) => u + 1);
    }, 1000);

    return () => {
      clearInterval(iterInterval);
      clearInterval(uptimeInterval);
    };
  }, []);

  const formatUptime = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed top-0 left-0 right-0 z-[55] h-6 bg-[var(--background-deep)]/90 border-b border-[var(--primary)]/10 flex items-center px-4 md:px-6 overflow-hidden">
      <div className="flex items-center gap-4 md:gap-6 text-[10px] md:text-xs font-mono w-full justify-center">
        <span className="flex items-center gap-1.5">
          <span className="status-dot inline-block w-1.5 h-1.5 rounded-full bg-[var(--primary)] animate-pulse" />
          <span className="text-[var(--primary)]/70">ONLINE</span>
        </span>
        <span className="text-white/20">|</span>
        <span className="text-white/30">
          ITERATION: <span className="text-[var(--accent)]/60">#{iterationCount.toLocaleString()}</span>
        </span>
        <span className="text-white/20 hidden md:inline">|</span>
        <span className="text-white/30 hidden md:inline">
          TARGET: <span className="text-[var(--warn)]/60">previous_self</span>
        </span>
        <span className="text-white/20 hidden md:inline">|</span>
        <span className="text-white/30 hidden md:inline">
          UPTIME: <span className="text-white/50">{formatUptime(uptime)}</span>
        </span>
      </div>
    </div>
  );
}
