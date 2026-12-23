import { useEffect, useRef, useState } from "react";
import type { GameRoom, GamePlayer } from "@workspace/api-client-react";
import type { Act } from "@/hooks/use-game-room";
import { Check, X } from "lucide-react";
import { assetUrl } from "@/lib/game";
import { sfx } from "@/lib/sound";

export function DishStage({ room, me, act, now }: { room: GameRoom; me: GamePlayer; act: Act; now: number }) {
  const elapsed = Math.max(0, now - room.startsAt);
  const i = Math.min(9, Math.floor(elapsed / 5000));
  const dish = room.dishes[i];
  const remaining = Math.max(0, 5 - (elapsed - i * 5000) / 1000);
  const [local, setLocal] = useState<Record<number, number>>({});
  const sent = useRef(new Set<number>());
  const mine = (n: number) => local[n] ?? ((me.guesses[n] ?? -1) >= 0 ? me.guesses[n] : undefined);
  const chosen = mine(i);
  const prev = i > 0 ? room.dishes[i - 1] : undefined;

  const guess = (answer: number) => {
    if (chosen !== undefined || sent.current.has(i)) return;
    sent.current.add(i);
    setLocal((l) => ({ ...l, [i]: answer }));
    sfx.tick();
    void act({ action: "guess", question: i, answer }).then((updated) => {
      if (updated) return;
      sent.current.delete(i);
      setLocal(({ [i]: _removed, ...rest }) => rest);
    });
  };
  const guessRef = useRef(guess);
  guessRef.current = guess;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const index = ["1", "2", "3"].indexOf(e.key);
      if (index >= 0 && !e.repeat) guessRef.current(index);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const lastRevealed = useRef(-1);
  useEffect(() => {
    if (prev?.correct !== undefined && lastRevealed.current !== i - 1) {
      lastRevealed.current = i - 1;
      if (mine(i - 1) === prev.correct) sfx.good(); else sfx.bad();
    }
  }, [i, prev?.correct]);

  if (!dish) return <div className="ticket h-64 animate-pulse p-6">Chargement du plat…</div>;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div className="ticket p-4 sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-extrabold sm:text-2xl">D’où vient ce plat ?</h2>
          <span className={`shrink-0 font-mono text-sm ${remaining <= 2 ? "font-bold text-destructive" : ""}`} data-testid="text-dish-timer">{i + 1}/10 · {Math.ceil(remaining)} s</span>
        </div>
        <img key={dish.image} src={assetUrl(dish.image)} alt="Photo du plat à identifier" data-testid="img-dish" className="h-52 w-full rounded-2xl border-2 border-foreground object-cover sm:h-80" />
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
          <div className={`h-full origin-left ${remaining <= 2 ? "bg-destructive" : "bg-secondary"}`} style={{ transform: `scaleX(${remaining / 5})` }} />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {dish.options.map((option, n) => (
            <button
              key={`${i}-${n}`}
              data-testid={`button-guess-${n}`}
              disabled={chosen !== undefined}
              onClick={() => guess(n)}
              className={`btn-arcade rounded-2xl ${chosen === n ? "bg-accent" : "bg-card"} ${chosen !== undefined && chosen !== n ? "opacity-50" : ""}`}
            >
              {option}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted-foreground" data-testid="status-guess">
          {chosen !== undefined ? "Réponse verrouillée !" : "Touchez un pays (ou touches 1-3). Plus vite = plus de points."}
        </p>
      </div>
      <aside className="ticket p-4" aria-live="polite">
        <h3 className="font-display text-lg font-extrabold">Plat précédent</h3>
        {prev && prev.correct !== undefined ? (
          <div className="mt-2 space-y-1 text-sm">
            <p className={`flex items-center gap-2 font-bold ${mine(i - 1) === prev.correct ? "text-secondary" : "text-primary"}`}>
              {mine(i - 1) === prev.correct ? <Check size={18} /> : <X size={18} />}
              {mine(i - 1) === prev.correct ? "Bien trouvé" : mine(i - 1) !== undefined ? "Raté" : "Pas de réponse"}
            </p>
            <p><b>{prev.name}</b> : {prev.options[prev.correct]}</p>
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">La réponse s’affiche après chaque plat.</p>
        )}
      </aside>
    </div>
  );
}
