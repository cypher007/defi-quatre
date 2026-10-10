import { useEffect, useRef, useState } from "react";
import type { GameRoom, GamePlayer } from "@workspace/api-client-react";
import type { Act } from "@/hooks/use-game-room";
import { DART_SEGMENTS } from "@/lib/game";
import { sfx } from "@/lib/sound";

const INK = "hsl(252 38% 15%)";
const CREAM = "hsl(40 70% 94%)";
const RED = "hsl(6 84% 54%)";
const TEAL = "hsl(172 58% 34%)";

function polar(r: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return [r * Math.sin(a), -r * Math.cos(a)];
}
function arc(r1: number, r2: number, a1: number, a2: number) {
  const [x1, y1] = polar(r2, a1), [x2, y2] = polar(r2, a2), [x3, y3] = polar(r1, a2), [x4, y4] = polar(r1, a1);
  return `M${x1} ${y1} A${r2} ${r2} 0 0 1 ${x2} ${y2} L${x3} ${y3} A${r1} ${r1} 0 0 0 ${x4} ${y4}Z`;
}

function Board() {
  return (
    <g>
      <circle r="1.16" fill={INK} />
      {DART_SEGMENTS.map((n, k) => {
        const a1 = k * 18 - 9, a2 = k * 18 + 9;
        const dark = k % 2 === 0;
        const ring = dark ? RED : TEAL;
        const [tx, ty] = polar(1.07, k * 18);
        return (
          <g key={n}>
            <path d={arc(0.09, 0.5, a1, a2)} fill={dark ? INK : CREAM} />
            <path d={arc(0.5, 0.56, a1, a2)} fill={ring} />
            <path d={arc(0.56, 0.88, a1, a2)} fill={dark ? INK : CREAM} />
            <path d={arc(0.88, 1, a1, a2)} fill={ring} />
            <text x={tx} y={ty + 0.035} textAnchor="middle" fontSize="0.1" fontWeight="800" fill={CREAM} fontFamily="Space Mono">{n}</text>
          </g>
        );
      })}
      <circle r="0.09" fill={TEAL} />
      <circle r="0.04" fill={RED} />
      {[0.09, 0.5, 0.56, 0.88, 1].map((r) => <circle key={r} r={r} fill="none" stroke="hsl(44 60% 70%)" strokeWidth="0.006" />)}
    </g>
  );
}

export function DartsStage({ me, act }: { room: GameRoom; me: GamePlayer; act: Act; getNow: () => number }) {
  const [aim, setAim] = useState({ x: 0, y: -0.35 });
  const aimRef = useRef(aim);
  const [holding, setHolding] = useState(false);
  const pointer = useRef<number | null>(null);
  const keyboardHeld = useRef(false);
  const last = useRef(0);
  const inflight = useRef(false);
  const [pending, setPending] = useState<{ x: number; y: number }[]>([]);
  const thrown = me.darts.length;
  const left = 10 - Math.max(thrown, pending.length + thrown);
  const leftRef = useRef(left);
  leftRef.current = left;
  const actRef = useRef(act);
  actRef.current = act;

  useEffect(() => setPending([]), [thrown]);

  const updateAim = (point: { x: number; y: number }) => {
    aimRef.current = point;
    setAim(point);
  };
  const pointerAim = (e: React.PointerEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const point = {
      x: Math.max(-1.25, Math.min(1.25, ((e.clientX - rect.left) / rect.width) * 2.5 - 1.25)),
      y: Math.max(-1.25, Math.min(1.25, ((e.clientY - rect.top) / rect.height) * 2.5 - 1.25)),
    };
    updateAim(point);
  };
  const throwDart = () => {
    const t = performance.now();
    if (inflight.current || t - last.current < 300 || leftRef.current <= 0) return;
    last.current = t;
    inflight.current = true;
    const { x, y } = aimRef.current;
    setPending((p) => [...p, { x, y }]);
    sfx.thud();
    void actRef.current({ action: "dart", x, y }).finally(() => {
      inflight.current = false;
      setPending([]);
    });
  };
  const throwRef = useRef(throwDart);
  throwRef.current = throwDart;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const offsets: Record<string, [number, number]> = { ArrowUp: [0, -.035], ArrowDown: [0, .035], ArrowLeft: [-.035, 0], ArrowRight: [.035, 0] };
      const delta = offsets[e.key];
      if (delta) {
        e.preventDefault();
        const point = { x: Math.max(-1.25, Math.min(1.25, aimRef.current.x + delta[0])), y: Math.max(-1.25, Math.min(1.25, aimRef.current.y + delta[1])) };
        aimRef.current = point;
        setAim(point);
      }
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        if (!e.repeat && !inflight.current && leftRef.current > 0 && pointer.current === null) {
          keyboardHeld.current = true;
          setHolding(true);
        }
      }
    };
    const onRelease = (e: KeyboardEvent) => {
      if ((e.code === "Space" || e.key === "Enter") && keyboardHeld.current) {
        e.preventDefault();
        keyboardHeld.current = false;
        setHolding(false);
        throwRef.current();
      }
    };
    const onBlur = () => {
      keyboardHeld.current = false;
      pointer.current = null;
      setHolding(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onRelease);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onRelease);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const lastDart = me.darts[me.darts.length - 1];

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_260px]">
      <button
        data-testid="button-throw"
        disabled={left <= 0}
        onPointerDown={(e) => {
          if (e.button !== 0 || pointer.current !== null || inflight.current || leftRef.current <= 0) return;
          e.preventDefault();
          e.currentTarget.focus();
          pointer.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          pointerAim(e);
          setHolding(true);
        }}
        onPointerMove={(e) => {
          if (pointer.current === e.pointerId || (pointer.current === null && e.pointerType === "mouse")) pointerAim(e);
        }}
        onPointerUp={(e) => {
          if (pointer.current !== e.pointerId) return;
          e.preventDefault();
          pointerAim(e);
          pointer.current = null;
          setHolding(false);
          throwDart();
          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        onPointerCancel={() => { pointer.current = null; setHolding(false); }}
        onLostPointerCapture={() => { pointer.current = null; setHolding(false); }}
        aria-label="Maintenir pour viser, relâcher pour lancer une fléchette"
        className={`no-touch focus-ring mx-auto block aspect-square w-full max-w-[min(560px,62dvh)] cursor-crosshair rounded-full ${holding ? "ring-4 ring-accent ring-offset-4 ring-offset-background" : ""}`}
      >
        <svg viewBox="-1.25 -1.25 2.5 2.5" className="h-full w-full drop-shadow-[6px_6px_0_hsl(252_38%_15%)]">
          <Board />
          {me.darts.map((d, i) => (
            <g key={i} transform={`translate(${d.x} ${d.y})`} className="pop-in">
              <circle r="0.035" fill="hsl(44 96% 56%)" stroke={INK} strokeWidth="0.012" />
              <path d="M0 0 L.13 -.24" stroke="hsl(210 20% 75%)" strokeWidth=".025" />
              <path d="M.09 -.17 L.05 -.3 L.2 -.28 L.13 -.2Z" fill={i % 2 ? RED : TEAL} stroke={CREAM} strokeWidth=".01" />
              <text y="-0.06" textAnchor="middle" fontSize="0.075" fontWeight="800" fill="hsl(44 96% 60%)" stroke={INK} strokeWidth="0.008" paintOrder="stroke">{d.score}</text>
            </g>
          ))}
          {pending.map((d, i) => <circle key={`p${i}`} cx={d.x} cy={d.y} r="0.03" fill="none" stroke="hsl(44 96% 56%)" strokeWidth="0.01" strokeDasharray="0.02 0.02" />)}
          <g transform={`translate(${aim.x} ${aim.y})`} pointerEvents="none" opacity={left > 0 ? 1 : 0.2}>
            <circle r="0.11" fill="none" stroke="hsl(44 96% 56%)" strokeWidth="0.018" />
            <circle r="0.11" fill="none" stroke={INK} strokeWidth="0.006" />
            <path d="M-0.17 0 H-0.05 M0.05 0 H0.17 M0 -0.17 V-0.05 M0 0.05 V0.17" stroke="hsl(44 96% 56%)" strokeWidth="0.018" strokeLinecap="round" />
            <circle r="0.012" fill={RED} />
          </g>
        </svg>
      </button>
      <aside className="ticket p-4">
        <p className="font-mono text-xs uppercase opacity-60">Fléchettes restantes</p>
        <p className="mt-2 rounded-xl bg-accent p-3 text-sm font-bold" data-testid="status-aim">{inflight.current ? "Fléchette en vol…" : holding ? "Vous visez… Relâchez pour lancer !" : left <= 0 ? "Vos 10 fléchettes ont été lancées." : "Maintenez → visez → relâchez"}</p>
        <div className="mt-2 flex flex-wrap gap-1.5" data-testid="text-darts-left">
          {Array.from({ length: 10 }).map((_, i) => (
            <svg key={i} width="18" height="40" viewBox="0 0 18 40" className={i < left ? "" : "opacity-20"} aria-hidden>
              <path d="M9 0 L9 26" stroke={INK} strokeWidth="2.5" />
              <path d="M9 26 L3 38 L9 34 L15 38Z" fill={i % 2 ? RED : TEAL} stroke={INK} strokeWidth="1.5" />
              <path d="M9 0 L7 6 L11 6Z" fill={INK} />
            </svg>
          ))}
        </div>
        {lastDart && (
          <p key={me.darts.length} className="pop-in mt-4 font-display text-4xl font-extrabold" data-testid="text-last-dart">
            +{lastDart.score * 10}
          </p>
        )}
        {lastDart && <p className="mt-1 text-sm font-semibold" data-testid="text-target-score">{lastDart.score === 0 ? "Hors cible" : `${lastDart.score} sur la cible`} · {me.darts.length}/10 tirs</p>}
        <p className="mt-3 text-sm text-muted-foreground">Maintenez le bouton de la souris ou le doigt, déplacez la mire, puis relâchez. Au clavier : flèches pour viser, relâchez Espace ou Entrée pour lancer. Points de la cible ×10.</p>
      </aside>
    </div>
  );
}
