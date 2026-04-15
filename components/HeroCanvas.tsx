'use client';

import { useEffect, useRef, useCallback } from 'react';

// ─── Types ───────────────────────────────────────────────────────────────────
interface Particle {
  x: number;
  y: number;
  r: number;
  rgb: [number, number, number];
  vx: number;
  vy: number;
  opacity: number;
  phase: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const BOKEH_COLORS = [
  '#e879f9', '#f472b6', '#fbbf24', '#a78bfa',
  '#fb7185', '#34d399', '#60a5fa', '#f9a8d4',
].map(hexToRgb);

// ─── Component ───────────────────────────────────────────────────────────────
export default function HeroCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef    = useRef<number>(0);
  const timeRef   = useRef(0);
  const ptRef     = useRef<Particle[]>([]);

  // ── Spawn particles ──────────────────────────────────────────────────────
  const spawnParticles = useCallback((w: number, h: number) => {
    ptRef.current = Array.from({ length: 75 }, () => {
      const rgb = BOKEH_COLORS[Math.floor(Math.random() * BOKEH_COLORS.length)];
      return {
        x:       Math.random() * w,
        y:       Math.random() * h,
        r:       5 + Math.random() * 22,
        rgb,
        vx:      (Math.random() - 0.5) * 0.18,
        vy:      -(0.06 + Math.random() * 0.22),
        opacity: 0.08 + Math.random() * 0.32,
        phase:   Math.random() * Math.PI * 2,
      };
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    // ── Resize ─────────────────────────────────────────────────────────────
    const resize = () => {
      canvas.width  = window.innerWidth;
      canvas.height = window.innerHeight;
      spawnParticles(canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize);

    // ── Bokeh particles ────────────────────────────────────────────────────
    const drawBokeh = (t: number) => {
      const { width: w, height: h } = canvas;
      ptRef.current.forEach(p => {
        // Move
        p.x += p.vx + Math.sin(t * 0.35 + p.phase) * 0.18;
        p.y += p.vy;
        if (p.y + p.r < 0)  { p.y = h + p.r; p.x = Math.random() * w; }
        if (p.x < -p.r)     p.x = w + p.r;
        if (p.x > w + p.r)  p.x = -p.r;

        // Soft bokeh disc — radial gradient, no ctx.filter needed
        const alpha = p.opacity * (0.65 + Math.sin(t + p.phase) * 0.35);
        const [r, g, b] = p.rgb;
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        grad.addColorStop(0,   `rgba(${r},${g},${b},${alpha})`);
        grad.addColorStop(0.45,`rgba(${r},${g},${b},${alpha * 0.5})`);
        grad.addColorStop(1,   `rgba(${r},${g},${b},0)`);

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      });
    };

    // ── Glowing organic ring ───────────────────────────────────────────────
    // Three-pass technique: wide+faint → medium → thin+bright
    // This avoids ctx.shadowBlur (expensive) while still producing a glow.
    const drawRing = (t: number) => {
      const cx = canvas.width  / 2;
      const cy = canvas.height / 2;
      const base = Math.min(canvas.width, canvas.height) * 0.265;
      const N = 220;

      // Build the morphing ring outline
      const pts: [number, number][] = [];
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2;
        const d =
          Math.sin(a * 4 + t * 0.55) * 17 +
          Math.cos(a * 3 - t * 0.38) * 11 +
          Math.sin(a * 7 + t * 0.82) *  6 +
          Math.cos(a * 2 - t * 0.20) *  8;
        const rr = base + d;
        pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
      }

      const drawPath = () => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
      };

      ctx.lineJoin = 'round';
      ctx.lineCap  = 'round';

      // Pass 1 — wide diffuse glow
      drawPath();
      ctx.strokeStyle = 'rgba(178, 224, 45, 0.10)';
      ctx.lineWidth   = 38;
      ctx.stroke();

      // Pass 2 — mid glow
      drawPath();
      ctx.strokeStyle = 'rgba(190, 230, 55, 0.28)';
      ctx.lineWidth   = 18;
      ctx.stroke();

      // Pass 3 — bright core
      drawPath();
      ctx.strokeStyle = 'rgba(210, 245, 80, 0.88)';
      ctx.lineWidth   = 4.5;
      ctx.stroke();
    };

    // ── Central sphere ─────────────────────────────────────────────────────
    // Small colored blobs inside hint at the botanical texture.
    const HINTS = [
      { ox: -0.22, oy:  0.28, color: [100, 40, 90]  as [number,number,number], size: 0.42 },
      { ox:  0.30, oy: -0.12, color: [38, 90, 38]   as [number,number,number], size: 0.38 },
      { ox: -0.10, oy: -0.25, color: [80, 30, 100]  as [number,number,number], size: 0.32 },
      { ox:  0.15, oy:  0.38, color: [100, 65, 30]  as [number,number,number], size: 0.28 },
      { ox: -0.30, oy: -0.10, color: [60, 20, 80]   as [number,number,number], size: 0.25 },
    ];

    const drawSphere = (t: number) => {
      const cx = canvas.width  / 2;
      const cy = canvas.height / 2;
      const r  = Math.min(canvas.width, canvas.height) * 0.195;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      // Dark base
      const base = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.35, r * 0.05, cx, cy, r);
      base.addColorStop(0,   '#1d1d09');
      base.addColorStop(0.55,'#060604');
      base.addColorStop(1,   '#000000');
      ctx.fillStyle = base;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      // Botanical colour hints — slow-drifting blobs
      HINTS.forEach((h, i) => {
        const hx = cx + h.ox * r + Math.sin(t * 0.18 + i * 1.3) * 5;
        const hy = cy + h.oy * r + Math.cos(t * 0.14 + i * 0.9) * 5;
        const hr = r * h.size;
        const [rr, gg, bb] = h.color;
        const g  = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr);
        g.addColorStop(0, `rgba(${rr},${gg},${bb},0.45)`);
        g.addColorStop(1, `rgba(${rr},${gg},${bb},0)`);
        ctx.beginPath();
        ctx.arc(hx, hy, hr, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
      });

      ctx.restore();

      // Sphere edge vignette (drawn outside clip so it feathers over edge)
      const edge = ctx.createRadialGradient(cx, cy, r * 0.58, cx, cy, r * 1.05);
      edge.addColorStop(0, 'rgba(0,0,0,0)');
      edge.addColorStop(1, 'rgba(0,0,0,0.92)');
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.05, 0, Math.PI * 2);
      ctx.fillStyle = edge;
      ctx.fill();
      ctx.restore();
    };

    // ── Render loop ────────────────────────────────────────────────────────
    const render = () => {
      timeRef.current += 0.011;
      const t = timeRef.current;

      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      drawBokeh(t);
      drawRing(t);
      drawSphere(t);

      rafRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener('resize', resize);
    };
  }, [spawnParticles]);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#050505]">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Text overlay — sits above the canvas */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
        <h1
          className="text-white text-center px-6"
          style={{
            fontFamily:  'var(--font-cormorant)',
            fontSize:    'clamp(34px, 5.2vw, 70px)',
            fontWeight:  300,
            lineHeight:  1.15,
            letterSpacing: '-0.01em',
            textShadow:  '0 2px 48px rgba(0,0,0,0.9), 0 0 80px rgba(0,0,0,0.6)',
          }}
        >
          Nurturing<br />human truths<br />into digital<br />blooms
        </h1>
      </div>
    </div>
  );
}
