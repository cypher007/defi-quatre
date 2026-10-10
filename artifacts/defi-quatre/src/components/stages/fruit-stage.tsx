import { useEffect, useRef } from "react";
import type { GameRoom } from "@workspace/api-client-react";
import type { Act } from "@/hooks/use-game-room";
import { FRUIT_INTERVAL, FRUIT_LIFE, fruitPos } from "@/lib/game";
import { sfx } from "@/lib/sound";
import { FRUIT_TYPES, fruitFor } from "@workspace/game-rules";
import { drawFruit } from "./fruit-art";

type Sliced = { t: number; angle: number };

export function FruitStage({ room, act, getNow, ownScore }: { room: GameRoom; act: Act; getNow: () => number; ownScore: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sliced = useRef(new Map<number, Sliced>());
  const trail = useRef<{ x: number; y: number; t: number }[]>([]);
  const pops = useRef<{ x: number; y: number; t: number; points: number }[]>([]);
  const down = useRef(false);
  const actRef = useRef(act);
  actRef.current = act;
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
      const baseRadius = Math.min(w, h) * 0.075;
      const first = Math.max(0, Math.floor((el - FRUIT_LIFE - 600) / FRUIT_INTERVAL));
      const last = Math.floor(el / FRUIT_INTERVAL);
      for (let i = first; i <= last; i++) {
        const age = el - i * FRUIT_INTERVAL;
        const s = sliced.current.get(i);
        const f = fruitFor(i, seed), R = baseRadius * f.radius;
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
            g.rect(side < 0 ? -R * 1.5 : 0, -R * 1.5, R * 1.5, R * 3);
            g.clip();
            drawFruit(g, f.kind, R);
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
        drawFruit(g, f.kind, R);
        g.restore();
        g.font = "800 13px 'Bricolage Grotesque', sans-serif";
        g.textAlign = "center";
        const label = f.points > 0 ? `+${f.points}` : "−100";
        g.fillStyle = f.points < 0 ? "#fff1f2" : "rgba(255,255,255,.92)";
        const labelY = y + R + 12;
        g.fillRect(x - 25, labelY - 12, 50, 19);
        g.fillStyle = f.points < 0 ? "#b91c1c" : "#1e1838";
        g.fillText(label, x, labelY + 2);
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
        g.fillStyle = p.points < 0 ? "#b91c1c" : "#1e1838";
        g.fillText(p.points > 0 ? `+${p.points}` : "−100", p.x * w, p.y * h - dt * 40);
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
    const baseRadius = Math.min(w, h) * 0.075;
    const now = getNow();
    const { startsAt, seed } = params.current;
    const el = now - startsAt;
    const last = Math.floor(el / FRUIT_INTERVAL);
    for (let i = Math.max(0, last - 4); i <= last; i++) {
      const age = el - i * FRUIT_INTERVAL;
      if (age < 0 || age > FRUIT_LIFE || sliced.current.has(i)) continue;
      const p = fruitPos(i, seed, age);
      const f = fruitFor(i, seed), R = baseRadius * f.radius * 1.15;
      if (Math.hypot((p.x - nx) * w, (p.y - ny) * h) < R) {
        sliced.current.set(i, { t: now, angle: Math.random() * Math.PI });
        if (f.points < 0) sfx.bad(); else sfx.slice();
        void actRef.current({ action: "slice", target: i }).then((updated) => {
          if (!updated) {
            sliced.current.delete(i);
          } else pops.current.push({ x: p.x, y: p.y, t: getNow(), points: f.points });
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
      <ul data-testid="fruit-points-legend" aria-label="Points par fruit et pénalité du piment" className="mb-3 flex flex-wrap gap-2">
        {FRUIT_TYPES.map(f => <li key={f.kind} className={`rounded-full border px-2 py-1 text-xs ${f.points < 0 ? "border-red-600 bg-red-50 text-red-800" : "border-foreground/20 bg-card"}`}>
          {f.name} <strong>{f.points > 0 ? "+" : "−"}{Math.abs(f.points)}</strong>
        </li>)}
      </ul>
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
      <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap justify-between gap-2">
        <span data-testid="text-fruit-score" className="rounded-full border-2 border-foreground bg-card px-3 py-1 font-mono text-sm font-bold">Score : {ownScore} pts</span>
        <span className="rounded-full border-2 border-red-700 bg-red-50 px-2 py-1 text-sm font-bold text-red-800">Piment : −100</span>
      </div>
      </div>
      <p className="mt-2 text-center text-sm text-muted-foreground">Cliquez ou glissez à travers les fruits (souris maintenue ou doigt).</p>
    </div>
  );
}
