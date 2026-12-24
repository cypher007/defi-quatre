import { useEffect, useRef, useState } from "react";
import type { GameRoom, GamePlayer } from "@workspace/api-client-react";
import { useClock, type Act } from "@/hooks/use-game-room";
import { puzzleDuration, puzzleScore } from "@workspace/game-rules";
import { assetUrl } from "@/lib/game";
import { tr } from "@/lib/i18n";
import { sfx } from "@/lib/sound";
import { Confetti } from "@/components/confetti";

/** Where a piece sits in the cut picture. */
const crop = (image: string, piece: number, side: number) => ({
  backgroundImage: `url(${assetUrl(image)})`,
  backgroundSize: `${side * 100}%`,
  backgroundPosition: `${((piece % side) * 100) / (side - 1)}% ${(Math.floor(piece / side) * 100) / (side - 1)}%`,
});

export function PuzzleStage({ room, me, act, getNow }: { room: GameRoom; me: GamePlayer; act: Act; getNow: () => number }) {
  const [tiles, setTiles] = useState(me.tiles);
  const side = Math.sqrt(tiles.length) || 3, total = side * side;
  const [selected, setSelected] = useState<number | null>(null);
  const [dragged, setDragged] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const drag = useRef<{ slot: number; x: number; y: number; el: HTMLElement; moved: boolean } | null>(null);
  const tilesRef = useRef(tiles);
  const queue = useRef(Promise.resolve());
  const pending = useRef(0);
  const serverTiles = useRef(me.tiles);
  serverTiles.current = me.tiles;
  const done = tiles.every((piece, slot) => piece === slot);
  const solved = me.solved || done;

  const show = (next: number[]) => { tilesRef.current = next; setTiles(next); };
  useEffect(() => {
    if (pending.current === 0) show(me.tiles);
  }, [me.tiles.join()]);
  useEffect(() => { if (done) sfx.good(); }, [done]);

  // Moves are sent one after the other so the server applies them in the order played.
  const swap = (from: number, to: number) => {
    setSelected(null);
    if (solved || from === to) return;
    const next = [...tilesRef.current];
    [next[from], next[to]] = [next[to]!, next[from]!];
    show(next);
    sfx.drop();
    pending.current++;
    queue.current = queue.current.then(async () => {
      const updated = await act({ action: "swap", from, to });
      pending.current--;
      const server = updated?.players.find((p) => p.id === me.id)?.tiles;
      if (!updated) show(serverTiles.current);
      else if (server && pending.current === 0) show(server);
    });
  };
  const tap = (slot: number) => {
    if (solved) return;
    if (selected === null) { setSelected(slot); sfx.lift(); }
    else if (selected === slot) setSelected(null);
    else swap(selected, slot);
  };
  const tapRef = useRef(tap);
  tapRef.current = tap;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const slot = Number(e.key) - 1;
      if (!e.repeat && Number.isInteger(slot) && slot >= 0 && slot < tilesRef.current.length) tapRef.current(slot);
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const slotAt = (x: number, y: number) => {
    const box = board.current!.getBoundingClientRect();
    const col = Math.floor(((x - box.left) / box.width) * side), row = Math.floor(((y - box.top) / box.height) * side);
    return col >= 0 && row >= 0 && col < side && row < side ? row * side + col : null;
  };
  // The dragged piece is moved directly: React only renders when the target changes.
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 8) return;
    if (!d.moved) { d.moved = true; setDragged(d.slot); setSelected(null); sfx.lift(); }
    d.el.style.translate = `${dx}px ${dy}px`;
    d.el.style.rotate = `${Math.max(-5, Math.min(5, e.movementX * 0.6))}deg`;
    const over = slotAt(e.clientX, e.clientY);
    setTarget(over === d.slot ? null : over);
  };
  const release = (e: React.PointerEvent | null) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    d.el.style.translate = d.el.style.rotate = "";
    setDragged(null);
    setTarget(null);
    if (!e) return;
    if (!d.moved) return tap(d.slot);
    const over = slotAt(e.clientX, e.clientY);
    if (over !== null) swap(d.slot, over);
  };

  const placed = tiles.filter((piece, slot) => piece === slot).length;
  const potential = useClock(getNow, (now) => (now >= room.endsAt ? 0 : puzzleScore(Math.floor((now - room.startsAt) / 250) * 250, puzzleDuration(room.settings))), 120);
  const gain = me.solved ? me.scores[room.stage] : potential;

  return (
    <div className="mx-auto grid min-h-0 w-full max-w-6xl flex-1 grid-rows-[auto_1fr] gap-3 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] flat:grid-cols-[1fr_240px] flat:grid-rows-1 lg:grid-cols-[1fr_300px] lg:grid-rows-1 lg:gap-6">
      <aside className="ticket flex items-center gap-3 p-2.5 flat:order-last flat:flex-col flat:items-stretch flat:self-center lg:order-last lg:flex-col lg:items-stretch lg:self-center lg:p-4">
        <img src={assetUrl(room.puzzle.image)} alt={tr("Image à reconstituer", "Picture to rebuild")} draggable={false} className="h-24 w-24 shrink-0 rounded-xl border-2 border-foreground object-cover short:h-20 short:w-20 lg:h-auto lg:w-full" />
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs uppercase opacity-60">{tr("Modèle", "Model")} · {room.puzzle.category}</p>
          <p className="truncate font-display text-lg font-extrabold lg:text-xl">{room.puzzle.name}</p>
          <p className="text-sm font-semibold" data-testid="status-puzzle">{solved ? tr("Image reconstituée !", "Picture complete!") : `${placed}/${total} ${tr("pièces bien placées", "pieces in place")}`}</p>
          <p className="mt-1 font-mono text-sm font-bold tabular-nums" data-testid="text-puzzle-reward">{solved ? tr("Gagné", "Won") : tr("À gagner", "To win")} : {gain} pts</p>
        </div>
        <p className="hidden text-sm text-muted-foreground lg:block">{tr("Glissez une pièce sur une autre pour les échanger, ou touchez les deux. Une coche verte indique une pièce bien placée.", "Drag one piece onto another to swap them, or tap both. A green tick marks a piece in place.")}{side === 3 && tr(" Au clavier : touches 1 à 9.", " On a keyboard: keys 1 to 9.")}</p>
      </aside>
      <div className="grid min-h-0 place-items-center [container-type:size]">
        <div className="table-mat relative w-[min(100cqw,100cqh)] rounded-2xl p-2 sm:p-3">
          <div ref={board} data-testid="puzzle-board" data-solved={solved} className="no-touch relative aspect-square w-full select-none">
            {Array.from({ length: total }, (_, piece) => piece).map((piece) => {
              const slot = tiles.indexOf(piece), good = piece === slot;
              return (
                <button
                  key={piece}
                  type="button"
                  data-slot={slot}
                  data-piece={piece}
                  data-testid={`puzzle-slot-${slot}`}
                  aria-label={`${tr("Case", "Slot")} ${slot + 1}${good ? tr(", bien placée", ", in place") : ""}`}
                  aria-pressed={selected === slot}
                  disabled={solved}
                  onPointerDown={(e) => {
                    if (e.button !== 0 || !e.isPrimary || solved) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    drag.current = { slot, x: e.clientX, y: e.clientY, el: e.currentTarget, moved: false };
                  }}
                  onPointerMove={move}
                  onPointerUp={release}
                  onPointerCancel={() => release(null)}
                  onClick={(e) => { if (e.detail === 0) tap(slot); }}
                  className={`tile focus-ring ${dragged === slot ? "held" : ""} ${selected === slot ? "chosen" : ""} ${target === slot ? "aimed" : ""} ${good ? "good" : ""}`}
                  style={{ ...crop(room.puzzle.image, piece, side), width: `${100 / side}%`, height: `${100 / side}%`, left: `${(slot % side) * (100 / side)}%`, top: `${Math.floor(slot / side) * (100 / side)}%` }}
                />
              );
            })}
            {solved && <div aria-hidden className="shine pointer-events-none absolute inset-0 rounded-lg" />}
          </div>
        </div>
        {solved && <Confetti />}
      </div>
    </div>
  );
}
