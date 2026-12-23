import { useEffect, useRef, useState } from "react";
import type { GameRoom, GamePlayer } from "@workspace/api-client-react";
import type { Act } from "@/hooks/use-game-room";
import { puzzleScore, PUZZLE_SIDE } from "@workspace/game-rules";
import { assetUrl } from "@/lib/game";
import { sfx } from "@/lib/sound";

/** Position d'une pièce dans l'image découpée. */
const crop = (image: string, piece: number) => ({
  backgroundImage: `url(${assetUrl(image)})`,
  backgroundSize: `${PUZZLE_SIDE * 100}%`,
  backgroundPosition: `${((piece % PUZZLE_SIDE) * 100) / (PUZZLE_SIDE - 1)}% ${(Math.floor(piece / PUZZLE_SIDE) * 100) / (PUZZLE_SIDE - 1)}%`,
});

export function PuzzleStage({ room, me, act, getNow }: { room: GameRoom; me: GamePlayer; act: Act; getNow: () => number }) {
  const [tiles, setTiles] = useState(me.tiles);
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ slot: number; x: number; y: number; dx: number; dy: number } | null>(null);
  const tilesRef = useRef(tiles);
  const queue = useRef(Promise.resolve());
  const pending = useRef(0);
  const serverTiles = useRef(me.tiles);
  serverTiles.current = me.tiles;
  const solved = me.solved;
  const locked = solved || tiles.every((piece, slot) => piece === slot);

  const show = (next: number[]) => { tilesRef.current = next; setTiles(next); };
  useEffect(() => {
    if (pending.current === 0) show(me.tiles);
  }, [me.tiles.join()]);
  useEffect(() => { if (solved) sfx.good(); }, [solved]);

  // Moves are sent one after the other so the server applies them in the order played.
  const swap = (from: number, to: number) => {
    setSelected(null);
    if (locked || from === to) return;
    const next = [...tilesRef.current];
    [next[from], next[to]] = [next[to], next[from]];
    show(next);
    sfx.step();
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
    if (locked) return;
    if (selected === null) { setSelected(slot); sfx.tick(); }
    else if (selected === slot) setSelected(null);
    else swap(selected, slot);
  };

  const release = (e: React.PointerEvent) => {
    if (!drag) return;
    setDrag(null);
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return tap(drag.slot);
    const target = document.elementsFromPoint(e.clientX, e.clientY)
      .map((el) => (el as HTMLElement).dataset.slot).find((s) => s !== undefined && Number(s) !== drag.slot);
    if (target !== undefined) swap(drag.slot, Number(target));
  };

  const placed = tiles.filter((piece, slot) => piece === slot).length;
  const gain = solved ? me.scores[3] : getNow() >= room.endsAt ? 0 : puzzleScore(getNow() - room.startsAt);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div className="ticket p-3 sm:p-5">
        <div className="no-touch mx-auto grid aspect-square w-full max-w-[520px] select-none grid-cols-3 gap-1 rounded-2xl border-2 border-foreground bg-foreground p-1" data-testid="puzzle-board">
          {tiles.map((piece, slot) => (
            <button
              key={piece}
              type="button"
              data-slot={slot}
              data-piece={piece}
              data-testid={`puzzle-slot-${slot}`}
              aria-label={`Case ${slot + 1}${piece === slot ? ", bien placée" : ""}`}
              aria-pressed={selected === slot}
              disabled={locked}
              onPointerDown={(e) => {
                if (e.button !== 0 || !e.isPrimary) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                setDrag({ slot, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
              }}
              onPointerMove={(e) => { if (drag?.slot === slot) setDrag({ ...drag, dx: e.clientX - drag.x, dy: e.clientY - drag.y }); }}
              onPointerUp={release}
              onPointerCancel={() => setDrag(null)}
              onClick={(e) => { if (e.detail === 0) tap(slot); }}
              className={`focus-ring relative touch-none rounded-md border-4 ${selected === slot ? "z-10 border-accent brightness-110" : piece === slot && !locked ? "border-secondary" : "border-transparent"} ${drag?.slot === slot ? "z-20 opacity-90 shadow-2xl" : ""}`}
              style={{ ...crop(room.puzzle.image, piece), transform: drag?.slot === slot ? `translate(${drag.dx}px, ${drag.dy}px)` : undefined }}
            />
          ))}
        </div>
      </div>
      <aside className="ticket p-4">
        <div className="flex items-center gap-3 lg:flex-col lg:items-stretch">
          <img src={assetUrl(room.puzzle.image)} alt="Image à reconstituer" className="h-28 w-28 shrink-0 rounded-xl border-2 border-foreground object-cover lg:h-auto lg:w-full" />
          <div>
            <p className="font-mono text-xs uppercase opacity-60">Modèle · {room.puzzle.category}</p>
            <p className="font-display text-xl font-extrabold">{room.puzzle.name}</p>
            <p className="text-sm font-semibold" data-testid="status-puzzle">{solved ? "Image reconstituée !" : `${placed}/9 pièces bien placées`}</p>
          </div>
        </div>
        <p className="mt-3 rounded-xl border-2 border-foreground bg-card p-3 font-mono text-sm font-bold" data-testid="text-puzzle-reward">
          {solved ? "Points gagnés" : "Gain si vous terminez maintenant"} : {gain} pts
        </p>
        <p className="mt-3 text-sm text-muted-foreground">Glissez une pièce sur une autre pour les échanger, ou touchez les deux l’une après l’autre. Un cadre vert indique une pièce bien placée.</p>
      </aside>
    </div>
  );
}
