import { useEffect, useRef, useState } from "react";
import type { GameRoom } from "@workspace/api-client-react";
import type { Act } from "@/hooks/use-game-room";
import { assetUrl } from "@/lib/game";
import { FRUIT_TYPES } from "@workspace/game-rules";
import { FruitEngine } from "./fruit-engine";

/** Points per fruit, drawn with the very sprites that will fly. */
export function FruitLegend({ className = "" }: { className?: string }) {
  return (
    <ul data-testid="fruit-points-legend" aria-label="Points par fruit et pénalité du piment" className={`flex justify-center gap-1 ${className}`}>
      {FRUIT_TYPES.map((f) => (
        <li key={f.kind} className="flex w-12 flex-col items-center sm:w-16">
          <span aria-hidden className="aspect-square w-full" style={{ backgroundImage: `url(${assetUrl(`fruits/${f.kind}.webp`)})`, backgroundSize: "800% 400%", backgroundPosition: `${(100 / 7) * (f.kind === "strawberry" ? 0 : 1)}% 0` }} />
          <span className="sr-only">{f.name}</span>
          <strong className={`rounded-full px-1.5 text-xs tabular-nums sm:text-sm ${f.points < 0 ? "bg-red-600 text-white" : "bg-white/90 text-foreground"}`}>{f.points > 0 ? "+" : "−"}{Math.abs(f.points)}</strong>
        </li>
      ))}
    </ul>
  );
}

export function FruitStage({ room, act, getNow, onLocalScore }: { room: GameRoom; act: Act; getNow: () => number; onLocalScore: (pending: number) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engine = useRef<FruitEngine | null>(null);
  const pending = useRef(0);
  const [burns, setBurns] = useState(0);
  const latest = useRef({ act, onLocalScore });
  latest.current = { act, onLocalScore };

  useEffect(() => {
    const instance = new FruitEngine({
      canvas: canvasRef.current!, getNow, startsAt: room.startsAt, seed: room.seed,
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
        aria-label="Tranchez les fruits en glissant le doigt ou la souris. Évitez les piments."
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
