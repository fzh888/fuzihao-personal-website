'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useRouter } from 'next/navigation';
import styles from './secret-admin-trigger.module.css';

const DEFAULT_HOLD_MS = 2500;
const PROGRESS_REVEAL_DELAY_MS = 1000;
const MOVEMENT_TOLERANCE_PX = 10;

export function SecretAdminTrigger({
  children,
  destination = '/contact/manage',
  className = '',
}: {
  children: React.ReactNode;
  destination?: string;
  className?: string;
}) {
  const router = useRouter();
  const revealTimerRef = useRef<number | null>(null);
  const completeTimerRef = useRef<number | null>(null);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const scrollCleanupRef = useRef<(() => void) | null>(null);
  const [showProgress, setShowProgress] = useState(false);

  const clearTimers = () => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    if (completeTimerRef.current !== null) {
      window.clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
  };

  const cancelPress = () => {
    clearTimers();
    scrollCleanupRef.current?.();
    scrollCleanupRef.current = null;
    startRef.current = null;
    setShowProgress(false);
  };

  useEffect(() => {
    return () => {
      clearTimers();
      scrollCleanupRef.current?.();
    };
  }, []);

  const handlePointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    cancelPress();
    startRef.current = { x: event.clientX, y: event.clientY };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic events and some embedded browsers do not expose pointer capture.
    }

    const onScroll = () => cancelPress();
    window.addEventListener('scroll', onScroll, { passive: true });
    scrollCleanupRef.current = () => window.removeEventListener('scroll', onScroll);

    revealTimerRef.current = window.setTimeout(() => {
      revealTimerRef.current = null;
      setShowProgress(true);
    }, PROGRESS_REVEAL_DELAY_MS);

    completeTimerRef.current = window.setTimeout(() => {
      completeTimerRef.current = null;
      cancelPress();
      router.push(destination);
    }, DEFAULT_HOLD_MS);
  };

  const handlePointerMove = (event: PointerEvent<HTMLSpanElement>) => {
    const start = startRef.current;
    if (!start) return;

    const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    if (distance > MOVEMENT_TOLERANCE_PX) cancelPress();
  };

  return (
    <span
      className={`relative inline-flex touch-pan-y select-none items-center ${className}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={cancelPress}
      onPointerCancel={cancelPress}
      onLostPointerCapture={cancelPress}
      onContextMenu={(event) => event.preventDefault()}
      onDragStart={(event) => event.preventDefault()}
    >
      {children}
      {showProgress && <span aria-hidden="true" className={styles.progress} />}
    </span>
  );
}
