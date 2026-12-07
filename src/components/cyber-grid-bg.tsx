'use client';

import { useEffect, useRef } from 'react';
import { rgba as brandRgba } from '@/lib/palette';

/** Hard caps so the layer can never spiral on huge / Retina screens. */
const MAX_DPR = 2;
const MAX_NODES = 180;
const MIN_SPACING = 64;
const MAX_SPACING = 150;
/** Max parallax travel (CSS px) for the near layer; far layer uses a fraction. */
const NEAR_PARALLAX = 16;

type Node = { x: number; y: number };
type Edge = { a: number; b: number };

/**
 * Unified "running system" particle grid, reused by every page via
 * `layout.tsx`. Optimised for a steady 60fps:
 *  - neighbour edges are pre-computed once per resize (regular lattice),
 *  - all same-colour lines / dots are batched into a single path per frame,
 *  - particle count scales with viewport area under a hard cap,
 *  - eager devices get mouse parallax, low-end / reduced-motion get a
 *    static frame with no rAF loop.
 */
export function CyberGridBg() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // ---- capability detection -------------------------------------------------
    const nav = navigator as Navigator & { deviceMemory?: number };
    const cores = nav.hardwareConcurrency ?? 8;
    const memory = nav.deviceMemory ?? 8;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const lowEnd = prefersReduced || cores <= 2 || memory <= 2;

    let width = 0;
    let height = 0;
    let spacing = 80;
    let nodes: Node[] = [];
    let edges: Edge[] = [];

    // ---- build / resize -------------------------------------------------------
    const build = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Adaptive spacing: density follows screen area but is clamped so the
      // node budget stays under MAX_NODES on any resolution.
      const area = width * height;
      const desired = Math.min(Math.max(area / 15000, 45), MAX_NODES);
      spacing = Math.sqrt(area / desired);
      spacing = Math.max(spacing, Math.sqrt(area / MAX_NODES)); // enforce cap
      spacing = Math.min(Math.max(spacing, MIN_SPACING), MAX_SPACING);

      // One extra ring of nodes on every side so the vertical drift (0..spacing)
      // and parallax never reveal a bare edge.
      const cols = Math.ceil(width / spacing) + 2;
      const rows = Math.ceil(height / spacing) + 2;
      const pad = spacing;

      nodes = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          nodes.push({ x: c * spacing - pad, y: r * spacing - pad });
        }
      }

      // Right / down / down-right / down-left covers every neighbour pair once
      // (orthogonal + diagonal lattice, matching the original 1.5*spacing look).
      edges = [];
      const idx = (r: number, c: number) => r * cols + c;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = idx(r, c);
          if (c + 1 < cols) edges.push({ a: i, b: idx(r, c + 1) });
          if (r + 1 < rows) {
            edges.push({ a: i, b: idx(r + 1, c) });
            if (c + 1 < cols) edges.push({ a: i, b: idx(r + 1, c + 1) });
            if (c > 0) edges.push({ a: i, b: idx(r + 1, c - 1) });
          }
        }
      }
    };

    build();

    // ---- static fallback (low-end / reduced motion) ---------------------------
    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      // Batched connection lines.
      ctx.beginPath();
      for (const e of edges) {
        const a = nodes[e.a];
        const b = nodes[e.b];
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.strokeStyle = brandRgba('accent', 0.08);
      ctx.lineWidth = 0.5;
      ctx.stroke();
      // Batched nodes.
      ctx.beginPath();
      for (const n of nodes) {
        ctx.moveTo(n.x + 1, n.y);
        ctx.arc(n.x, n.y, 1, 0, Math.PI * 2);
      }
      ctx.fillStyle = brandRgba('accent', 0.2);
      ctx.fill();
    };

    if (lowEnd) {
      drawStatic();
      const onResize = () => {
        build();
        drawStatic();
      };
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }

    // ---- animated path --------------------------------------------------------
    let rafId = 0;
    let running = true;
    let scrollY = 0;
    let offset = 0;

    // Mouse parallax state (near-layer target is lerped toward pointer).
    let targetX = 0;
    let targetY = 0;
    let px = 0;
    let py = 0;

    const pulses: { x: number; y: number; radius: number; maxRadius: number; opacity: number }[] = [];
    let lastPulse = 0;

    const handleScroll = () => {
      scrollY = window.scrollY;
    };
    const handlePointer = (e: MouseEvent) => {
      targetX = ((e.clientX - width / 2) / (width / 2)) * NEAR_PARALLAX;
      targetY = ((e.clientY - height / 2) / (height / 2)) * NEAR_PARALLAX;
    };
    const handleLeave = () => {
      targetX = 0;
      targetY = 0;
    };

    const onResize = () => {
      build();
      // spacing may have changed → restart drift at a seamless phase.
      offset = 0;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', onResize);
    if (finePointer) {
      window.addEventListener('mousemove', handlePointer, { passive: true });
      window.addEventListener('mouseleave', handleLeave, { passive: true });
    }

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(rafId);
      } else if (!running) {
        running = true;
        rafId = requestAnimationFrame(frame);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const frame = (now: number) => {
      ctx.clearRect(0, 0, width, height);

      const scrollFactor = Math.min(scrollY / 500, 3);
      const speed = 0.3 + scrollFactor * 0.5;

      // Smooth parallax lerp (frame-rate tolerant enough for 60fps).
      px += (targetX - px) * 0.08;
      py += (targetY - py) * 0.08;

      // Seamless vertical drift: the lattice is periodic in `spacing`, so
      // wrapping offset in [0, spacing) looks continuous with no jump.
      offset = (offset + speed * 0.35) % spacing;

      // Spawn pulses (fewer per second the deeper you scroll → calmer).
      if (now - lastPulse > 3000 - scrollFactor * 500) {
        lastPulse = now;
        pulses.push({
          x: Math.random() * width,
          y: Math.random() * height,
          radius: 0,
          maxRadius: 200 + Math.random() * 200,
          opacity: 0.15 + Math.random() * 0.1,
        });
      }

      // Update pulse rings.
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.radius += speed * 1.5;
        if (1 - p.radius / p.maxRadius <= 0) pulses.splice(i, 1);
      }

      // ---- far layer: connection lines --------------------------------------
      const lineDx = px * 0.35;
      const lineDy = py * 0.35 + offset;
      ctx.save();
      ctx.translate(lineDx, lineDy);

      const basePath = new Path2D();
      const boostPath = new Path2D();
      for (const e of edges) {
        const a = nodes[e.a];
        const b = nodes[e.b];
        let boost = false;
        const midX = (a.x + b.x) * 0.5;
        const midY = (a.y + b.y) * 0.5;
        for (const p of pulses) {
          const dxp = midX - p.x;
          const dyp = midY - p.y;
          const pd = Math.sqrt(dxp * dxp + dyp * dyp);
          if (pd < p.radius + 30 && pd > p.radius - 30) {
            boost = true;
            break;
          }
        }
        const path = boost ? boostPath : basePath;
        path.moveTo(a.x, a.y);
        path.lineTo(b.x, b.y);
      }
      // Base line brightness raised again (0.03 → 0.045).
      ctx.strokeStyle = brandRgba('accent', 0.045);
      ctx.lineWidth = 0.5;
      ctx.stroke(basePath);
      // Pulse-lit lines raised in step (0.09 → 0.12).
      ctx.strokeStyle = brandRgba('accent', 0.12);
      ctx.lineWidth = 0.6;
      ctx.stroke(boostPath);
      ctx.restore();

      // ---- near layer: pulses + node dots ----------------------------------
      const nearDx = px * 0.9;
      const nearDy = py * 0.9 + offset;
      ctx.save();
      ctx.translate(nearDx, nearDy);

      // Pulse rings — brightness nudged again (0.6 → 0.68).
      ctx.lineWidth = 1.4;
      for (const p of pulses) {
        const life = 1 - p.radius / p.maxRadius;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.strokeStyle = brandRgba('primary', p.opacity * life * 0.68);
        ctx.stroke();
      }

      // Node dots, batched into base vs. pulse-lit paths.
      const dotBase = new Path2D();
      const dotBoost = new Path2D();
      for (const n of nodes) {
        let boosted = false;
        for (const p of pulses) {
          const dxn = n.x - p.x;
          const dyn = n.y - p.y;
          const pd = Math.sqrt(dxn * dxn + dyn * dyn);
          if (pd < p.radius + 20 && pd > p.radius - 20) {
            boosted = true;
            break;
          }
        }
        const path = boosted ? dotBoost : dotBase;
        path.moveTo(n.x + 1, n.y);
        path.arc(n.x, n.y, 1, 0, Math.PI * 2);
      }
      ctx.fillStyle = brandRgba('accent', 0.15);
      ctx.fill(dotBase);
      ctx.fillStyle = brandRgba('accent', 0.55);
      ctx.fill(dotBoost);
      ctx.restore();

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      running = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('mousemove', handlePointer);
      window.removeEventListener('mouseleave', handleLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="cyber-grid-layer fixed inset-0 pointer-events-none z-0"
      style={{ opacity: 0.72 }}
      aria-hidden="true"
    />
  );
}
