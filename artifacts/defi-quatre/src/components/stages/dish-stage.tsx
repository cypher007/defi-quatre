import { useEffect, useRef, useState } from "react";
import type { GameRoom, GamePlayer } from "@workspace/api-client-react";
import { useClock, type Act } from "@/hooks/use-game-room";
import { CountdownBar } from "@/components/scoreboard";
import { Progress } from "./quiz-stage";
import { Check, X } from "lucide-react";
import { assetUrl } from "@/lib/game";
import { sfx } from "@/lib/sound";

const SLOT = 5000;

export function DishStage({ room, me, act, getNow }: { room: GameRoom; me: GamePlayer; act: Act; getNow: () => number }) {
  const i = useClock(getNow, (now) => Math.max(0, Math.min(9, Math.floor((now - room.startsAt) / SLOT))));
  const seconds = useClock(getNow, (now) => Math.max(0, Math.ceil((room.startsAt + (i + 1) * SLOT - now) / 1000)));
  const dish = room.dishes[i];
  const [local, setLocal] = useState<Record<number, number>>({});
  const sent = useRef(new Set<number>());
  const mine = (n: number) => local[n] ?? ((me.guesses[n] ?? -1) >= 0 ? me.guesses[n] : undefined);
  const chosen = mine(i);
  const prev = i > 0 ? room.dishes[i - 1] : undefined;
  const right = prev?.correct !== undefined && mine(i - 1) === prev.correct;

  const guess = (answer: number) => {
    if (chosen !== undefined || sent.current.has(i)) return;
    sent.current.add(i);
    setLocal((l) => ({ ...l, [i]: answer }));
    sfx.lift();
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
      if (right) sfx.good(); else sfx.bad();
    }
  }, [i, prev?.correct, right]);

  if (!dish) return <div className="ticket m-3 h-64 animate-pulse p-6">Chargement du plat…</div>;

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col gap-3 p-3 short:gap-2 flat:py-1.5">
      <div className="flex items-center justify-between gap-2 flat:hidden">
        <h2 className="font-display text-xl font-extrabold sm:text-3xl">D’où vient ce plat ?</h2>
        <Progress index={i} items={room.dishes} mine={mine} />
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-3xl border-[2.5px] border-foreground bg-foreground shadow-[0_6px_0_hsl(var(--ink)),0_18px_30px_-10px_hsl(var(--ink)/.45)]">
        <img key={dish.image} src={assetUrl(dish.image)} alt="Photo du plat à identifier" data-testid="img-dish" draggable={false} className="serve absolute inset-0 h-full w-full object-cover" />
        {prev?.correct !== undefined && (
          <p key={i} aria-live="polite" className="slide-in absolute inset-x-3 top-3 flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-full border-2 border-foreground bg-card px-3 py-1.5 text-sm font-semibold">
            {right ? <Check size={18} className="shrink-0 text-emerald-700" aria-label="Bien trouvé" /> : <X size={18} className="shrink-0 text-primary" aria-label="Raté" />}
            <span className="truncate"><b>{prev.name}</b> : {prev.options[prev.correct]}</span>
          </p>
        )}
      </div>
      <div className="mt-1 flex items-center gap-3">
        <CountdownBar from={room.startsAt + i * SLOT} to={room.startsAt + (i + 1) * SLOT} getNow={getNow} color={seconds <= 2 ? "hsl(var(--destructive))" : "hsl(172 58% 34%)"} className="h-3 flex-1 bg-card" />
        <span className={`w-24 whitespace-nowrap text-right font-mono text-sm tabular-nums ${seconds <= 2 ? "font-bold text-destructive" : ""}`} data-testid="text-dish-timer">{i + 1}/10 · {seconds}s</span>
      </div>
      <div className="grid gap-2.5 pb-[max(.5rem,env(safe-area-inset-bottom))] sm:grid-cols-3 sm:gap-3">
        {dish.options.map((option, n) => (
          <button
            key={`${i}-${n}`}
            data-testid={`button-guess-${n}`}
            disabled={chosen !== undefined}
            onClick={() => guess(n)}
            className={`btn-arcade min-h-14 rounded-2xl px-3 py-2 text-lg short:min-h-12 short:py-1 flat:min-h-10 ${chosen === n ? "picked bg-accent" : "bg-card"} ${chosen !== undefined && chosen !== n ? "faded" : ""}`}
          >
            <span className="hidden font-mono text-sm opacity-50 lg:inline">{n + 1}</span> {option}
          </button>
        ))}
      </div>
    </div>
  );
}
