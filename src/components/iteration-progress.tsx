'use client';

import { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';

const iterations = [
  { id: 'v0.0', label: 'INIT' },
  { id: 'v1.0', label: 'WORKLOG' },
  { id: 'v2.0', label: '学习笔记' },
  { id: 'v3.0', label: 'ABOUT' },
  { id: 'v∞', label: '...' },
];

export function IterationProgress() {
  const [current, setCurrent] = useState(0);
  const [iterationCount, setIterationCount] = useState(2847);
  const containerRef = useRef<HTMLDivElement>(null);

  // Track scroll position to update current iteration
  useEffect(() => {
    const handleScroll = () => {
      const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = scrollHeight > 0 ? window.scrollY / scrollHeight : 0;
      const idx = Math.min(
        Math.floor(progress * (iterations.length - 1)),
        iterations.length - 1
      );
      setCurrent(idx);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Increment iteration counter
  useEffect(() => {
    const interval = setInterval(() => {
      setIterationCount((c) => c + 1);
    }, 3000 + Math.random() * 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div
      ref={containerRef}
      className="pointer-events-none fixed right-3 md:right-6 top-1/2 -translate-y-1/2 z-40 hidden md:flex flex-col items-center gap-1"
    >
      {/* Version markers */}
      {iterations.map((iter, i) => (
        <div key={iter.id} className="flex items-center gap-2">
          <motion.div
            className="relative flex items-center"
            animate={{
              scale: i === current ? 1.2 : 1,
            }}
            transition={{ duration: 0.3 }}
          >
            {/* Dot */}
            <div
              className={`progress-dot w-2 h-2 rounded-full transition-all duration-300 ${
                i === current
                  ? 'bg-[var(--primary)] shadow-[0_0_8px_var(--primary)]'
                  : i < current
                  ? 'bg-[var(--primary)]/40'
                  : 'bg-white/10'
              }`}
            />
            {/* Label */}
            <span
              className={`absolute right-5 whitespace-nowrap text-[10px] font-mono transition-all duration-300 ${
                i === current
                  ? 'text-[var(--primary)] opacity-100'
                  : 'text-muted-foreground/30 opacity-0 hover:opacity-100'
              }`}
            >
              {iter.id} {iter.label}
            </span>
          </motion.div>
        </div>
      ))}

      {/* Connecting line */}
      <div className="absolute top-0 bottom-0 left-[3px] w-px bg-white/5 -z-10" />
      <motion.div
        className="absolute top-0 left-[3px] w-px bg-gradient-to-b from-[var(--primary)] to-[var(--primary)]/20 -z-10"
        animate={{
          height: `${(current / (iterations.length - 1)) * 100}%`,
        }}
        transition={{ duration: 0.3 }}
      />

      {/* Iteration counter */}
      <div className="mt-4 text-[9px] font-mono text-[var(--primary)]/40 text-center">
        <div>#{iterationCount.toLocaleString()}</div>
      </div>
    </div>
  );
}
