import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { StageProps } from "@/hooks/use-questions";
import { Confetti } from "@/components/confetti";
import { assetUrl } from "@/lib/game";
import { tr } from "@/lib/i18n";
import { sfx } from "@/lib/sound";

const GAP = 8;
/** Biggest square cards that fill the space in full rows, whatever the screen. */
function useGrid(count: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [grid, setGrid] = useState({ cols: 4, size: 60 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => {
      let best = { cols: 1, size: 0 };
      for (let cols = 2; cols <= 10; cols++) {
        const rows = Math.ceil(count / cols);
        const size = Math.floor(Math.min((el.clientWidth - GAP * (cols - 1)) / cols, (el.clientHeight - GAP * (rows - 1)) / rows, 170));
        if (count % cols === 0 && size > best.size) best = { cols, size };
      }
      setGrid(best);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [count]);
  return { ref, grid };
}

export function MemoryStage({ room, me, act }: StageProps) {
  const { cards } = room, { ref, grid } = useGrid(cards.length);
  const [open, setOpen] = useState<number[]>([]);
  const [mine, setMine] = useState<number[]>([]);
  const queue = useRef(Promise.resolve());
  const found = [...new Set([...me.found, ...mine])], done = found.length === cards.length;

  useEffect(() => {
    if (open.length < 2) return;
    const id = setTimeout(() => setOpen([]), 900);
    return () => clearTimeout(id);
  }, [open]);
  useEffect(() => { if (done) sfx.good(); }, [done]);

  const flip = (n: number) => {
    if (done || found.includes(n) || (open.length === 1 && open[0] === n)) return;
    // A quick player does not have to wait for the previous pair to close.
    if (open.length !== 1) { sfx.lift(); setOpen([n]); return; }
    const first = open[0]!, match = cards[first] === cards[n];
    if (match) { setMine((m) => [...m, first, n]); setOpen([]); sfx.drop(); } else { setOpen([first, n]); sfx.lift(); }
    // One after the other, so the server counts them in the order played.
    queue.current = queue.current.then(async () => {
      const updated = await act({ action: "pair", from: first, to: n });
      if (!updated && match) setMine((m) => m.filter((c) => c !== first && c !== n));
    });
  };

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-2 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between font-semibold flat:hidden">
        <h2 className="whitespace-nowrap font-display text-lg min-[380px]:text-xl font-extrabold sm:text-3xl">{tr("Retrouvez les paires", "Find the pairs")}</h2>
        <p data-testid="status-memory" className="whitespace-nowrap font-mono text-xs sm:text-sm">{found.length / 2}/{cards.length / 2} {tr("paires", "pairs")} · {me.misses} {tr(me.misses > 1 ? "erreurs" : "erreur", me.misses === 1 ? "miss" : "misses")}</p>
      </div>
      <div ref={ref} className="relative grid min-h-0 flex-1 place-content-center" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.size}px)`, gap: GAP }} data-testid="memory-board">
        {cards.map((image, n) => {
          const paired = found.includes(n), up = paired || open.includes(n);
          return (
            <button key={n} type="button" data-testid={`card-${n}`} data-up={up} disabled={paired || done} onClick={() => flip(n)} style={{ height: grid.size }}
              aria-label={`${tr("Carte", "Card")} ${n + 1}${paired ? tr(", paire trouvée", ", pair found") : up ? tr(", retournée", ", face up") : tr(", cachée", ", face down")}`}
              className={`memory-card focus-ring ${up ? "up" : ""} ${paired ? "paired" : ""}`}>
              <span className="face back" aria-hidden>?</span>
              <span className="face front" aria-hidden style={up ? { backgroundImage: `url(${assetUrl(image)})` } : undefined} />
            </button>
          );
        })}
        {done && <Confetti />}
      </div>
    </div>
  );
}
