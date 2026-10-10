import { useEffect, useRef, useState } from "react";
import type { GameRoom, GamePlayer } from "@workspace/api-client-react";
import type { Act } from "@/hooks/use-game-room";
import { Check, X } from "lucide-react";
import { sfx } from "@/lib/sound";

const LETTERS = ["A", "B", "C", "D"];

export function QuizStage({ room, me, act, now }: { room: GameRoom; me: GamePlayer; act: Act; now: number }) {
  const elapsed = now - room.startsAt;
  const qi = Math.max(0, Math.min(9, room.questionIndex ?? Math.floor(elapsed / 10000)));
  const q = room.quiz[qi];
  const remaining = Math.max(0, 10 - (elapsed % 10000) / 1000);
  const [local, setLocal] = useState<Record<number, number>>({});
  const sent = useRef(new Set<number>());
  const serverAnswer = me.answers?.[qi];
  const chosen = local[qi] ?? (serverAnswer != null && serverAnswer >= 0 ? serverAnswer : undefined);
  const prev = qi > 0 ? room.quiz[qi - 1] : undefined;
  const prevMine = qi > 0 ? (local[qi - 1] ?? me.answers?.[qi - 1]) : undefined;

  const answer = (a: number) => {
    if (chosen !== undefined || sent.current.has(qi)) return;
    sent.current.add(qi);
    setLocal((l) => ({ ...l, [qi]: a }));
    sfx.tick();
    void act({ action: "answer", question: qi, answer: a }).then((updated) => {
      if (!updated) {
        sent.current.delete(qi);
        setLocal((previous) => {
          const next = { ...previous };
          delete next[qi];
          return next;
        });
      }
    });
  };
  const answerRef = useRef(answer);
  answerRef.current = answer;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toUpperCase();
      const idx = ["1", "2", "3", "4"].indexOf(k) >= 0 ? ["1", "2", "3", "4"].indexOf(k) : LETTERS.indexOf(k);
      if (idx >= 0) answerRef.current(idx);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const lastRevealed = useRef(-1);
  useEffect(() => {
    if (prev?.correct !== undefined && lastRevealed.current !== qi - 1) {
      lastRevealed.current = qi - 1;
      if (prevMine === prev.correct) sfx.good(); else sfx.bad();
    }
  }, [qi, prev?.correct, prevMine]);

  if (!q) return <div className="ticket h-64 animate-pulse p-6">Chargement de la question…</div>;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div key={qi} className="ticket rise p-5 sm:p-7">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="rounded-full bg-[hsl(262_52%_52%)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary-foreground">{q.category}</span>
          <span className={`font-mono text-sm ${remaining <= 3 ? "text-destructive font-bold" : ""}`} data-testid="text-question-timer">Question {qi + 1}/10 · {Math.ceil(remaining)} s</span>
        </div>
        <h2 data-testid="text-question" className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">{q.text}</h2>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
          <div className={`h-full origin-left ${remaining <= 3 ? "bg-destructive" : "bg-[hsl(262_52%_52%)]"}`} style={{ transform: `scaleX(${Math.max(0, remaining / 10)})` }} />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {q.options.map((o, i) => (
            <button
              key={i}
              data-testid={`button-answer-${i}`}
              disabled={chosen !== undefined}
              onClick={() => answer(i)}
              className={`btn-arcade justify-start rounded-2xl text-left ${chosen === i ? "bg-accent" : "bg-card"} ${chosen !== undefined && chosen !== i ? "opacity-50" : ""}`}
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-foreground font-mono text-background">{LETTERS[i]}</span>
              <span>{o}</span>
            </button>
          ))}
        </div>
        <p className="mt-4 text-sm text-muted-foreground" data-testid="status-answer">
          {chosen !== undefined ? "Réponse verrouillée. Le verdict tombe à la fin du chrono." : "Touches 1-4 ou A-D. Une seule réponse, plus elle est rapide, plus le bonus grimpe."}
        </p>
      </div>
      <aside className="ticket p-4" aria-live="polite">
        <h3 className="font-display text-lg font-extrabold">Verdict précédent</h3>
        <p className="my-3 rounded-xl bg-accent p-3 text-sm font-semibold">10 secondes pour répondre. Bonne réponse : 100 points + jusqu’à 900 de bonus de rapidité !</p>
        {prev && prev.correct !== undefined ? (
          <div className="mt-2 space-y-2 text-sm">
            <div className={`flex items-center gap-2 font-bold ${prevMine === prev.correct ? "text-secondary" : "text-primary"}`}>
              {prevMine === prev.correct ? <Check size={18} /> : <X size={18} />}
              {prevMine === prev.correct ? "Bonne réponse" : prevMine != null && prevMine >= 0 ? "Raté" : "Pas de réponse"}
            </div>
            <p className="font-semibold">{prev.text}</p>
            <p>Réponse : <b>{prev.options[prev.correct]}</b></p>
            {prev.explanation && <p className="text-muted-foreground">{prev.explanation}</p>}
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">Les réponses s'affichent ici après chaque question.</p>
        )}
        {room.quizSource && <p className="mt-4 font-mono text-[11px] uppercase opacity-60">Source : {room.quizSource}</p>}
      </aside>
    </div>
  );
}
