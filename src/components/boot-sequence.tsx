'use client';

import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const bootLines = [
  { text: '> SYSTEM INIT...', delay: 0 },
  { text: '> LOADING MODULE: self-improvement.engine', delay: 300 },
  { text: '> ITERATION COUNT: ∞', delay: 600 },
  { text: '> TARGET: previous_self', delay: 850 },
  { text: '> LOADING ASSETS: experience / projects / skills', delay: 1100 },
  { text: '> CALIBRATING DISPLAY...', delay: 1400 },
  { text: '> STATUS: running...', delay: 1700 },
];

interface BootSequenceProps {
  onComplete: () => void;
}

export function BootSequence({ onComplete }: BootSequenceProps) {
  const [visibleLines, setVisibleLines] = useState<number>(0);
  const [phase, setPhase] = useState<'typing' | 'flash' | 'done'>('typing');

  const finishBoot = useCallback(() => {
    setPhase('flash');
    setTimeout(() => {
      setPhase('done');
      onComplete();
    }, 300);
  }, [onComplete]);

  useEffect(() => {
    bootLines.forEach((line, i) => {
      setTimeout(() => {
        setVisibleLines(i + 1);
      }, line.delay);
    });
    setTimeout(finishBoot, 2400);
  }, [finishBoot]);

  return (
    <AnimatePresence>
      {phase !== 'done' && (
        <motion.div
          className="fixed inset-0 z-[100] bg-[var(--background-deep)] flex items-center justify-center overflow-hidden"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          {/* Scanlines overlay */}
          <div className="absolute inset-0 pointer-events-none scanlines" />

          {/* CRT vignette */}
          <div className="absolute inset-0 pointer-events-none crt-vignette" />

          {/* Terminal content */}
          <div className="w-full max-w-xl px-8">
            <div className="font-mono text-sm md:text-base space-y-2">
              {bootLines.slice(0, visibleLines).map((line, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.15 }}
                  className="flex items-center gap-2"
                >
                  <span className="text-[var(--primary)]">{line.text}</span>
                  {i === visibleLines - 1 && phase === 'typing' && (
                    <span className="inline-block w-2 h-4 bg-[var(--primary)] animate-pulse" />
                  )}
                </motion.div>
              ))}
            </div>

            {/* Progress bar */}
            <div className="mt-8 h-1 bg-white/5 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] rounded-full"
                initial={{ width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: 2.2, ease: 'easeInOut' }}
              />
            </div>
            <div className="mt-2 flex justify-between text-xs font-mono text-muted-foreground/40">
              <span>BOOT</span>
              <span>INFINITE PROGRESS v∞</span>
            </div>
          </div>

          {/* Flash overlay */}
          {phase === 'flash' && (
            <motion.div
              className="absolute inset-0 bg-[var(--primary)]"
              initial={{ opacity: 0.3 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
