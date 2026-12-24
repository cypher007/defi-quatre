import { useEffect, useRef, useState } from "react";
import type { GameRoom, GamePlayer } from "@workspace/api-client-react";
import { useClock, type Act } from "@/hooks/use-game-room";
import { CountdownBar } from "@/components/scoreboard";
import { Check, X } from "lucide-react";
import { sfx } from "@/lib/sound";

const LETTERS = ["A", "B", "C", "D"];
const SLOT = 10000;

/** One dot per question: green, red, or still to come. */
export function Progress({ index, items, mine }: { index: number; items: { correct?: number }[]; mine: (n: number) => number | undefined }) {
  return (
    <span className="flex gap-1" aria-hidden>
      {items.map((item, n) => (
        <span key={n} className={`h-2.5 w-2.5 rounded-full border-2 border-foreground ${n === index ? "bg-accent" : n > index || item.correct === undefined ? "bg-transparent opacity-40" : mine(n) === item.correct ? "bg-emerald-500" : "bg-primary"}`} />
      ))}
    </span>
  );
}

export function QuizStage({ room, me, act, getNow }: { room: GameRoom; me: GamePlayer; act: Act; getNow: () => number }) {
  const qi = useClock(getNow, (now) => Math.max(0, Math.min(9, Math.floor((now - room.startsAt) / SLOT))));
  const seconds = useClock(getNow, (now) => Math.max(0, Math.ceil((room.startsAt + (qi + 1) * SLOT - now) / 1000)));
  const q = room.quiz[qi];
  const [local, setLocal] = useState<Record<number, number>>({});
  const sent = useRef(new Set<number>());
  const mine = (n: number) => local[n] ?? ((me.answers?.[n] ?? -1) >= 0 ? me.answers[n] : undefined);
  const chosen = mine(qi);
  const prev = qi > 0 ? room.quiz[qi - 1] : undefined;
  const right = prev?.correct !== undefined && mine(qi - 1) === prev.correct;

  const answer = (a: number) => {
    if (chosen !== undefined || sent.current.has(qi)) return;
    sent.current.add(qi);
    setLocal((l) => ({ ...l, [qi]: a }));
    sfx.lift();
    void act({ action: "answer", question: qi, answer: a }).then((updated) => {
      if (updated) return;
      sent.current.delete(qi);
      setLocal(({ [qi]: _refused, ...rest }) => rest);
    });
  };
  const answerRef = useRef(answer);
  answerRef.current = answer;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toUpperCase(), number = ["1", "2", "3", "4"].indexOf(k);
      const idx = number >= 0 ? number : LETTERS.indexOf(k);
      if (idx >= 0) answerRef.current(idx);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const lastRevealed = useRef(-1);
  useEffect(() => {
    if (prev?.correct !== undefined && lastRevealed.current !== qi - 1) {
      lastRevealed.current = qi - 1;
      if (right) sfx.good(); else sfx.bad();
    }
  }, [qi, prev?.correct, right]);
  useEffect(() => { if (chosen === undefined && seconds > 0 && seconds <= 3) sfx.hurry(); }, [seconds, chosen]);

  if (!q) return <div className="ticket m-3 h-64 animate-pulse p-6">Chargement de la question…</div>;

  return (
    <div className="mx-auto grid min-h-0 w-full max-w-6xl flex-1 grid-rows-[1fr_auto] gap-3 p-3 short:gap-2 flat:gap-1.5 flat:py-2 lg:grid-cols-[1fr_300px] lg:grid-rows-1 lg:content-center lg:py-8">
      <div key={qi} className="ticket slide-in flex min-h-0 flex-col p-4 short:p-3 sm:p-7 flat:p-3 lg:self-center">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-[hsl(262_52%_52%)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary-foreground">{q.category}</span>
          <Progress index={qi} items={room.quiz} mine={mine} />
        </div>
        <div className="flex min-h-0 flex-1 overflow-y-auto py-4 short:py-2 sm:py-6 flat:py-1">
          <h2 data-testid="text-question" className={`my-auto font-display font-extrabold leading-tight flat:text-xl ${q.text.length > 95 ? "text-[clamp(1.1rem,4.6vw,1.9rem)] short:text-base" : "text-[clamp(1.4rem,5.6vw,2.4rem)] short:text-xl"}`}>{q.text}</h2>
        </div>
        <div className="mb-3 flex items-center gap-3 short:mb-2">
          <CountdownBar from={room.startsAt + qi * SLOT} to={room.startsAt + (qi + 1) * SLOT} getNow={getNow} color={seconds <= 3 ? "hsl(var(--destructive))" : "hsl(262 52% 52%)"} className="h-3 flex-1 bg-muted" />
          <span className={`w-24 whitespace-nowrap text-right font-mono text-sm tabular-nums ${seconds <= 3 ? "font-bold text-destructive" : ""}`} data-testid="text-question-timer">{qi + 1}/10 · {seconds}s</span>
        </div>
        <div className="grid gap-2.5 short:gap-2 sm:grid-cols-2 sm:gap-3 flat:gap-2">
          {q.options.map((o, i) => (
            <button
              key={i}
              data-testid={`button-answer-${i}`}
              disabled={chosen !== undefined}
              onClick={() => answer(i)}
              className={`btn-arcade min-h-14 justify-start rounded-2xl px-3 py-2 text-left leading-tight short:min-h-12 short:py-1 sm:min-h-16 flat:min-h-11 ${chosen === i ? "picked bg-accent" : "bg-card"} ${chosen !== undefined && chosen !== i ? "faded" : ""}`}
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-foreground font-mono text-background">{LETTERS[i]}</span>
              <span>{o}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-center text-sm text-muted-foreground short:hidden" data-testid="status-answer">
          {chosen !== undefined ? "Réponse verrouillée, verdict à la fin du chrono." : <><span className="lg:hidden">Plus vite = plus de points, jusqu’à 1000.</span><span className="hidden lg:inline">Touches 1-4 ou A-D. Plus vite = plus de points, jusqu’à 1000.</span></>}
        </p>
      </div>
      <aside key={`verdict-${prev?.correct !== undefined ? qi : "attente"}`} className={`ticket slide-in min-h-[92px] p-3 text-sm short:min-h-0 short:py-1.5 lg:self-center lg:p-5 ${prev?.correct === undefined ? "hidden lg:block" : ""}`} aria-live="polite">
        {prev?.correct !== undefined ? (
          <>
            <p className={`flex items-center gap-2 font-bold ${right ? "text-emerald-700" : "text-primary"}`}>
              {right ? <Check size={18} /> : <X size={18} />}
              {right ? "Bien vu" : mine(qi - 1) !== undefined ? "Raté" : "Pas de réponse"} : {prev.options[prev.correct]}
            </p>
            <p className="mt-2 hidden font-semibold lg:block">{prev.text}</p>
            {prev.explanation && <p className="mt-1 line-clamp-2 text-muted-foreground short:line-clamp-1 flat:hidden lg:line-clamp-none">{prev.explanation}</p>}
          </>
        ) : <p className="text-muted-foreground">La bonne réponse s’affiche ici après chaque question.</p>}
        {room.quizSource && <p className="mt-4 hidden font-mono text-[11px] uppercase opacity-60 lg:block">Source : {room.quizSource}</p>}
      </aside>
    </div>
  );
}
