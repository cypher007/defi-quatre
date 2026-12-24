import { useEffect, useRef, useState } from "react";
import type { GamePlayer, GameRoom } from "@workspace/api-client-react";
import type { Act } from "@/hooks/use-game-room";
import { assetUrl } from "@/lib/game";
import { tr } from "@/lib/i18n";
import { FRUIT_TYPES, GOLD, ICE, type TargetKind } from "@workspace/game-rules";
import { FruitEngine } from "./fruit-engine";

const NAMES: Record<TargetKind, [string, string]> = {
  banana: ["Banane", "Banana"], apple: ["Pomme", "Apple"], grapes: ["Raisins", "Grapes"], watermelon: ["Pastèque", "Watermelon"], orange: ["Orange", "Orange"],
  strawberry: ["Fraise", "Strawberry"], chili: ["Piment, à éviter", "Chilli, to avoid"], gold: ["Fruit d’or", "Golden fruit"], ice: ["Fruit glacé, ralentit le temps", "Frozen fruit, slows time"],
};
const SPECIAL = { gold: { sheet: "apple", filter: "sepia(1) saturate(7) hue-rotate(2deg) brightness(1.15)", sign: "★" }, ice: { sheet: "orange", filter: "hue-rotate(170deg) saturate(1.2) brightness(1.25)", sign: "❄" } } as const;
/** Points per fruit, drawn with the very sprites that will fly. */
export function FruitLegend({ className = "" }: { className?: string }) {
  return (
    <ul data-testid="fruit-points-legend" aria-label={tr("Points par fruit et pénalité du piment", "Points per fruit and chilli penalty")} className={`flex w-full justify-center gap-0.5 px-2 sm:gap-1 ${className}`}>
      {[...FRUIT_TYPES, GOLD, ICE].map((f) => {
        const special = f.kind === "gold" || f.kind === "ice" ? SPECIAL[f.kind] : undefined, sign = special?.sign ?? (f.points < 0 ? "✕" : "");
        return (
          <li key={f.kind} className="relative flex min-w-0 max-w-16 flex-1 flex-col items-center">
            <span aria-hidden className="aspect-square w-full" style={{ filter: special?.filter, backgroundImage: `url(${assetUrl(`fruits/${special?.sheet ?? f.kind}.webp`)})`, backgroundSize: "800% 400%", backgroundPosition: `${(100 / 7) * (f.kind === "strawberry" ? 0 : 1)}% 0` }} />
            {sign && <span aria-hidden className={`absolute right-0 top-0 grid h-4 w-4 place-items-center rounded-full text-[10px] font-bold leading-none sm:h-5 sm:w-5 sm:text-xs ${f.points < 0 ? "bg-red-700 text-white" : "bg-white text-foreground"}`}>{sign}</span>}
            <span className="sr-only">{tr(...NAMES[f.kind])}</span>
            <strong className={`rounded-full px-1 text-[11px] tabular-nums sm:px-1.5 sm:text-sm ${f.points < 0 ? "bg-red-700 text-white" : "bg-white/90 text-foreground"}`}>{f.points > 0 ? "+" : "−"}{Math.abs(f.points)}</strong>
          </li>
        );
      })}
    </ul>
  );
}

export function FruitStage({ room, me, act, getNow, onLocalScore }: { room: GameRoom; me: GamePlayer; act: Act; getNow: () => number; onLocalScore: (pending: number) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engine = useRef<FruitEngine | null>(null);
  const pending = useRef(0);
  const start = useRef({ settings: room.settings, sliced: me.slices, frozen: me.frozen });
  const [burns, setBurns] = useState(0);
  const latest = useRef({ act, onLocalScore });
  latest.current = { act, onLocalScore };

  useEffect(() => {
    const instance = new FruitEngine({
      canvas: canvasRef.current!, getNow, startsAt: room.startsAt, seed: room.seed, ...start.current,
      calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
      onSlice: (target, points) => {
        // Points show at once; the server's total takes over when its reply arrives.
        const change = (by: number) => { pending.current += by; latest.current.onLocalScore(pending.current); };
        change(points);
        void latest.current.act({ action: "slice", target }, { silent: true }).then(() => change(-points));
      },
      onBurn: () => setBurns((n) => n + 1),
    });
    engine.current = instance;
    return () => { instance.destroy(); engine.current = null; };
  }, [getNow, room.startsAt, room.seed]);

  const at = (e: { clientX: number; clientY: number }) => {
    const box = canvasRef.current!.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top] as const;
  };
  return (
    <div className="relative min-h-0 flex-1" key={room.startsAt}>
      <canvas
        ref={canvasRef}
        data-testid="canvas-fruit"
        aria-label={tr("Tranchez les fruits en glissant le doigt ou la souris. Évitez les piments.", "Slice the fruit by swiping with a finger or the mouse. Avoid the chillies.")}
        className="no-touch absolute inset-0 block h-full w-full cursor-crosshair"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          engine.current?.down(e.pointerId, ...at(e));
        }}
        onPointerMove={(e) => {
          const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
          for (const p of events.length ? events : [e.nativeEvent]) engine.current?.move(e.pointerId, ...at(p), p.timeStamp, e.pointerType === "mouse");
        }}
        onPointerUp={(e) => engine.current?.up(e.pointerId)}
        onPointerCancel={(e) => engine.current?.up(e.pointerId)}
      />
      {burns > 0 && <div key={burns} aria-hidden className="burn pointer-events-none absolute inset-0" />}
      <FruitLegend className="pointer-events-none absolute inset-x-0 bottom-2 opacity-80" />
    </div>
  );
}
