'use client';

import { motion } from 'framer-motion';
import { ReactNode, useRef, useEffect, useState } from 'react';

interface GlitchTextProps {
  children: ReactNode;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'span' | 'p' | 'div';
}

export function GlitchText({
  children,
  className = '',
  as: Tag = 'span',
}: GlitchTextProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [glitching, setGlitching] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    let interval: number | null = null;
    let timeout: number | null = null;

    const clearTimers = () => {
      if (interval !== null) {
        window.clearInterval(interval);
        interval = null;
      }
      if (timeout !== null) {
        window.clearTimeout(timeout);
        timeout = null;
      }
    };

    const stop = () => {
      clearTimers();
      setGlitching(false);
    };

    const trigger = () => {
      setGlitching(true);
      if (timeout !== null) window.clearTimeout(timeout);
      timeout = window.setTimeout(() => {
        timeout = null;
        setGlitching(false);
      }, 200);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          if (interval !== null) return;
          trigger();
          interval = window.setInterval(() => {
            if (Math.random() > 0.7) trigger();
          }, 4000);
        } else {
          stop();
        }
      },
      { threshold: 0.5 }
    );

    if (ref.current) observer.observe(ref.current);
    return () => {
      observer.disconnect();
      clearTimers();
    };
  }, []);

  return (
    <Tag
      ref={ref as React.RefObject<HTMLDivElement>}
      className={`relative inline-block ${className}`}
    >
      <span className={glitching ? 'glitch-active' : ''}>{children}</span>
      {glitching && (
        <>
          <span
            className="absolute inset-0 text-[var(--accent)] opacity-70"
            style={{ clipPath: 'inset(20% 0 40% 0)', transform: 'translate(-2px, 0)' }}
            aria-hidden
          >
            {children}
          </span>
          <span
            className="absolute inset-0 text-[#ff0040] opacity-50"
            style={{ clipPath: 'inset(60% 0 10% 0)', transform: 'translate(2px, 0)' }}
            aria-hidden
          >
            {children}
          </span>
        </>
      )}
    </Tag>
  );
}
