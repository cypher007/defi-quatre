import { useEffect, useRef } from "react";

const COLORS = ["#e80b45", "#fbbf24", "#4a2be0", "#22c7c0", "#ff7ac0", "#ffffff"];

/** One burst of paper confetti, then the canvas goes idle. */
export function Confetti({ pieces = 130 }: { pieces?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = ref.current!, g = c.getContext("2d")!, w = innerWidth, h = innerHeight;
    c.width = w; c.height = h;
    const bits = Array.from({ length: pieces }, (_, i) => {
      const side = i % 2 ? 1 : -1, a = -Math.PI / 2 - side * (0.15 + Math.random() * 0.7), v = h * (0.75 + Math.random() * 0.75);
      return { x: side < 0 ? w * 0.05 : w * 0.95, y: h * 0.75, vx: -side * Math.abs(Math.cos(a) * v) * 0.9, vy: Math.sin(a) * v, r: 4 + Math.random() * 5, spin: Math.random() * 9, turn: Math.random() * 7, color: COLORS[i % COLORS.length]! };
    });
    let raf = 0, last = performance.now();
    const start = last;
    const loop = (t: number) => {
      const dt = Math.min(0.04, (t - last) / 1000);
      last = t;
      g.clearRect(0, 0, w, h);
      if (t - start > 4500) return;
      for (const b of bits) {
        b.vy += h * 1.15 * dt; b.vx *= 1 - 1.1 * dt;
        // Paper reaches a slow terminal speed and flutters.
        if (b.vy > h * 0.3) b.vy = h * 0.3;
        b.x += (b.vx + Math.sin(t / 220 + b.turn) * 40) * dt; b.y += b.vy * dt; b.turn += b.spin * dt;
        g.save(); g.translate(b.x, b.y); g.rotate(b.turn); g.scale(1, Math.cos(b.turn * 1.7));
        g.fillStyle = b.color; g.globalAlpha = Math.min(1, (4500 - (t - start)) / 900); g.fillRect(-b.r, -b.r * 0.6, b.r * 2, b.r * 1.2);
        g.restore();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [pieces]);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-50 h-full w-full" />;
}
