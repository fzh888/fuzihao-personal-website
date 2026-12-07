'use client';

import { motion } from 'framer-motion';
import { ReactNode, useRef, useState, useEffect } from 'react';

interface IterationSectionProps {
  children: ReactNode;
  version: string;
  label: string;
  className?: string;
  id?: string;
}

export function IterationSection({
  children,
  version,
  label,
  className = '',
  id,
}: IterationSectionProps) {
  const ref = useRef<HTMLElement>(null);
  const [wireframe, setWireframe] = useState(true);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && wireframe) {
          // Brief wireframe phase then reveal
          setTimeout(() => setWireframe(false), 300);
        }
      },
      { threshold: 0.15 }
    );

    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [wireframe]);

  return (
    <section
      ref={ref}
      id={id}
      className={`relative py-16 md:py-24 border-t border-white/[0.04] ${className}`}
    >
      {/* Version tag */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4 }}
        className="section-container mb-4"
      >
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-mono text-[var(--primary)]/50 tracking-wider">
            {version}
          </span>
          <span className="text-[10px] font-mono text-white/15 uppercase tracking-widest">
            {label}
          </span>
          <div className="flex-1 h-px bg-gradient-to-r from-white/[0.06] to-transparent" />
        </div>
      </motion.div>

      {/* Content with wireframe transition */}
      <div
        className={`transition-all duration-500 ${
          wireframe ? 'opacity-0 translate-y-4' : 'opacity-100 translate-y-0'
        }`}
      >
        {children}
      </div>

      {/* Next iteration hint */}
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.5, duration: 0.4 }}
        className="section-container mt-8"
      >
        <div className="flex items-center justify-center gap-2 text-[10px] font-mono text-white/10">
          <span>↓</span>
          <span>NEXT ITERATION</span>
          <span>↓</span>
        </div>
      </motion.div>
    </section>
  );
}
