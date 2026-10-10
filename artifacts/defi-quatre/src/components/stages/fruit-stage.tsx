import { useEffect, useRef, useState } from "react";
import type { GameRoom } from "@workspace/api-client-react";
import type { Act } from "@/hooks/use-game-room";
import { FRUIT_INTERVAL, FRUIT_LIFE, fruitPos } from "@/lib/game";
import { sfx } from "@/lib/sound";

const FRUITS = [
  { body: "#f2542d", in: "#ffd6a8", leaf: "#1f8a70" },
  { body: "#2f9e5b", in: "#ff5470", leaf: "#14532d" },
  { body: "#7b3fa0", in: "#f4c6ff", leaf: "#1f8a70" },
  { body: "#f7c92e", in: "#fff4b8", leaf: "#2f9e5b" },
  { body: "#e8364f", in: "#fff1e0", leaf: "#1f8a70" },
];

type Sliced = { t: number; angle: number };

export function FruitStage({ room, act, getNow, ownCount }: { room: GameRoom; act: Act; getNow: () => number; ownCount: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sliced = useRef(new Map<number, Sliced>());
  const trail = useRef<{ x: number; y: number; t: number }[]>([]);
  const pops = useRef<{ x: number; y: number; t: number }[]>([]);
  const down = useRef(false);
  const actRef = useRef(act);
  actRef.current = act;
  const [combo, setCombo] = useState(0);
  const params = useRef({ startsAt: room.startsAt, seed: room.seed });
  params.current = { startsAt: room.startsAt, seed: room.seed };

  useEffect(() => {
    const c = canvasRef.current!;
    const g = c.getContext("2d")!;
    let raf = 0;
    const loop = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = c.clientWidth, h = c.clientHeight;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      // backdrop stripes
      for (let k = 0; k < 12; k++) {
        g.fillStyle = k % 2 ? "rgba(255,240,215,0.5)" : "rgba(255,225,190,0.35)";
        g.fillRect((k * w) / 12, 0, w / 12, h);
      }
      const now = getNow();
      const { startsAt, seed } = params.current;
      const el = now - startsAt;
      const R = Math.min(w, h) * 0.075;
      const first = Math.max(0, Math.floor((el - FRUIT_LIFE - 600) / FRUIT_INTERVAL));
      const last = Math.floor(el / FRUIT_INTERVAL);
      for (let i = first; i <= last; i++) {
        const age = el - i * FRUIT_INTERVAL;
        const s = sliced.current.get(i);
        const f = FRUITS[(i + seed) % FRUITS.length];
        if (s) {
          const dt = (now - s.t) / 1000;
          if (dt > 0.7) continue;
          const p = fruitPos(i, seed, Math.min(age, FRUIT_LIFE));
          for (const side of [-1, 1]) {
            g.save();
            g.translate(p.x * w + side * dt * 140, p.y * h + dt * dt * 600);
            g.rotate(s.angle + side * dt * 4);
            g.globalAlpha = 1 - dt / 0.7;
            g.beginPath();
            g.arc(0, 0, R, side < 0 ? Math.PI / 2 : -Math.PI / 2, side < 0 ? Math.PI * 1.5 : Math.PI / 2);
            g.closePath();
            g.fillStyle = f.body; g.fill();
            g.beginPath(); g.arc(0, 0, R * 0.78, side < 0 ? Math.PI / 2 : -Math.PI / 2, side < 0 ? Math.PI * 1.5 : Math.PI / 2); g.closePath();
            g.fillStyle = f.in; g.fill();
            g.restore();
          }
          continue;
        }
        if (age < 0 || age > FRUIT_LIFE) continue;
        const p = fruitPos(i, seed, age);
        const x = p.x * w, y = p.y * h;
        g.save();
        g.translate(x, y);
        g.rotate(age / 400 + i);
        g.fillStyle = "rgba(30,20,60,0.18)";
        g.beginPath(); g.ellipse(4, 6, R, R, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = f.body; g.strokeStyle = "#1e1838"; g.lineWidth = 3;
        g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = "rgba(255,255,255,0.45)";
        g.beginPath(); g.ellipse(-R * 0.35, -R * 0.35, R * 0.28, R * 0.16, -0.7, 0, Math.PI * 2); g.fill();
        g.fillStyle = f.leaf;
        g.beginPath(); g.ellipse(R * 0.2, -R * 1.05, R * 0.35, R * 0.16, -0.5, 0, Math.PI * 2); g.fill(); g.stroke();
        g.restore();
      }
      // trail
      trail.current = trail.current.filter((t) => now - t.t < 160);
      if (trail.current.length > 1) {
        g.lineCap = "round";
        for (let k = 1; k < trail.current.length; k++) {
          const a = trail.current[k - 1], b = trail.current[k];
          g.strokeStyle = `rgba(255,255,255,${k / trail.current.length})`;
          g.lineWidth = 2 + (k / trail.current.length) * 8;
          g.beginPath(); g.moveTo(a.x * w, a.y * h); g.lineTo(b.x * w, b.y * h); g.stroke();
        }
      }
      pops.current = pops.current.filter((p) => now - p.t < 800);
      g.font = "800 22px 'Bricolage Grotesque', sans-serif";
      g.textAlign = "center";
      for (const p of pops.current) {
        const dt = (now - p.t) / 800;
        g.globalAlpha = 1 - dt;
        g.fillStyle = "#1e1838";
        g.fillText("+10", p.x * w, p.y * h - dt * 40);
        g.globalAlpha = 1;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [getNow]);

  const tryHit = (nx: number, ny: number) => {
    const c = canvasRef.current!;
    const w = c.clientWidth, h = c.clientHeight;
    const R = Math.min(w, h) * 0.075 * 1.25;
    const now = getNow();
    const { startsAt, seed } = params.current;
    const el = now - startsAt;
    const last = Math.floor(el / FRUIT_INTERVAL);
    for (let i = Math.max(0, last - 4); i <= last; i++) {
      const age = el - i * FRUIT_INTERVAL;
      if (age < 0 || age > FRUIT_LIFE || sliced.current.has(i)) continue;
      const p = fruitPos(i, seed, age);
      if (Math.hypot((p.x - nx) * w, (p.y - ny) * h) < R) {
        sliced.current.set(i, { t: now, angle: Math.random() * Math.PI });
        pops.current.push({ x: p.x, y: p.y, t: now });
        sfx.slice();
        setCombo((c) => c + 1);
        void actRef.current({ action: "slice", target: i }).then((updated) => {
          if (!updated) {
            sliced.current.delete(i);
            setCombo((value) => Math.max(0, value - 1));
          }
        });
      }
    }
  };

  const toNorm = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        data-testid="canvas-fruit"
        className="no-touch block h-[58dvh] min-h-[320px] w-full cursor-crosshair rounded-2xl border-[2.5px] border-foreground bg-[#ffe9cf]"
        onPointerDown={(e) => {
          down.current = true;
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          const p = toNorm(e);
          trail.current.push({ ...p, t: getNow() });
          tryHit(p.x, p.y);
        }}
        onPointerMove={(e) => {
          if (!down.current && e.pointerType !== "mouse") return;
          const p = toNorm(e);
          if (down.current) {
            trail.current.push({ ...p, t: getNow() });
            tryHit(p.x, p.y);
          }
        }}
        onPointerUp={() => (down.current = false)}
        onPointerCancel={() => (down.current = false)}
      />
      <div className="pointer-events-none absolute left-3 top-3 rounded-full border-2 border-foreground bg-card px-3 py-1 font-mono text-sm font-bold">
        Tranchés : {Math.max(combo, ownCount)}
      </div>
      <p className="mt-2 text-center text-sm text-muted-foreground">Cliquez ou glissez à travers les fruits (souris maintenue ou doigt).</p>
    </div>
  );
}
