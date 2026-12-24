import { useEffect, useRef } from "react";
import { CountdownBar } from "@/components/scoreboard";
import { useQuestions, type StageProps } from "@/hooks/use-questions";
import { assetUrl, gameInfo } from "@/lib/game";
import { categoryLabel, tr } from "@/lib/i18n";
import { sfx } from "@/lib/sound";
import { Check, X } from "lucide-react";

const LETTERS = ["A", "B", "C", "D"];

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

/** Quiz, citizenship and sums show a text; dishes and flags show a picture. */
export function ChoiceStage(props: StageProps) {
  const { room, getNow } = props;
  const round = useQuestions(props);
  const { game, i, count, from, to, seconds, question: q, prev, right, mine, chosen, pick } = round;
  const { color } = gameInfo(game), hurry = seconds <= (game === "quiz" || game === "citizen" ? 3 : 2);
  const pickRef = useRef(pick);
  pickRef.current = pick;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toUpperCase(), number = ["1", "2", "3", "4"].indexOf(k), index = number >= 0 ? number : LETTERS.indexOf(k);
      if (index >= 0) pickRef.current(index);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => { if (chosen === undefined && seconds > 0 && hurry) sfx.hurry(); }, [seconds, chosen, hurry]);

  if (!q) return <div className="ticket m-3 h-64 animate-pulse p-6">{tr("Chargement…", "Loading…")}</div>;

  const timer = (track: string) => (
    <div className="flex items-center gap-3">
      <CountdownBar from={from} to={to} getNow={getNow} color={hurry ? "hsl(var(--destructive))" : color} className={`h-3 flex-1 ${track}`} />
      <span className={`w-24 whitespace-nowrap text-right font-mono text-sm tabular-nums ${hurry ? "font-bold text-destructive" : ""}`} data-testid="text-question-timer">{i + 1}/{count} · {seconds}s</span>
    </div>
  );
  const verdict = right ? tr("Bien vu", "Well done") : mine(i - 1) !== undefined ? tr("Raté", "Missed") : tr("Pas de réponse", "No answer");
  const look = (n: number) => `${chosen === n ? "picked bg-accent" : "bg-card"} ${chosen !== undefined && chosen !== n ? "faded" : ""}`;

  if (q.image) {
    const flag = game === "flags";
    return (
      <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col gap-3 p-3 short:gap-2 flat:py-1.5">
        <div className="flex items-center justify-between gap-2 flat:hidden">
          <h2 className="whitespace-nowrap font-display text-lg font-extrabold min-[380px]:text-xl sm:text-3xl">{flag ? tr("À qui est ce drapeau ?", "Whose flag is this?") : tr("D’où vient ce plat ?", "Where is this dish from?")}</h2>
          <Progress index={i} items={room.questions} mine={mine} />
        </div>
        <div className={`relative min-h-0 flex-1 overflow-hidden rounded-3xl border-[2.5px] border-foreground shadow-[0_6px_0_hsl(var(--ink)),0_18px_30px_-10px_hsl(var(--ink)/.45)] ${flag ? "bg-[hsl(205_60%_82%)]" : "bg-foreground"}`}>
          <img key={q.image} src={assetUrl(q.image)} alt={flag ? tr("Drapeau à reconnaître", "Flag to recognise") : tr("Photo du plat à identifier", "Photo of the dish to identify")} data-testid="img-question" draggable={false}
            className={`serve absolute inset-0 h-full w-full ${flag ? "object-contain p-[max(1rem,6%)] drop-shadow-[0_6px_8px_rgba(20,15,50,.45)]" : "object-cover"}`} />
          {prev?.correct !== undefined && (
            <p key={i} aria-live="polite" className="slide-in absolute inset-x-3 top-3 flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-full border-2 border-foreground bg-card px-3 py-1.5 text-sm font-semibold">
              {right ? <Check size={18} className="shrink-0 text-emerald-700" aria-label={verdict} /> : <X size={18} className="shrink-0 text-primary" aria-label={verdict} />}
              <span className="truncate">{flag ? <b>{prev.name}</b> : <><b>{prev.name}</b> : {prev.options[prev.correct]}</>}</span>
            </p>
          )}
        </div>
        <div className="mt-1">{timer("bg-card")}</div>
        <div className={`grid gap-2.5 pb-[max(.5rem,env(safe-area-inset-bottom))] sm:gap-3 ${q.options.length === 4 ? "grid-cols-2 flat:grid-cols-4" : "sm:grid-cols-3"}`}>
          {q.options.map((option, n) => (
            <button key={`${i}-${n}`} data-testid={`button-answer-${n}`} disabled={chosen !== undefined} onClick={() => pick(n)}
              className={`btn-arcade min-h-14 rounded-2xl px-2 py-2 leading-tight short:min-h-12 short:py-1 flat:min-h-10 ${option.length > 16 ? "text-sm sm:text-base" : "text-base sm:text-lg"} ${look(n)}`}>
              <span className="hidden font-mono text-sm opacity-50 lg:inline">{n + 1}</span> <span className="min-w-0 hyphens-auto [overflow-wrap:anywhere]">{option}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const text = q.text ?? "", sum = game === "math";
  return (
    <div className="mx-auto grid min-h-0 w-full max-w-6xl flex-1 grid-rows-[1fr_auto] gap-3 p-3 short:gap-2 flat:gap-1.5 flat:py-2 lg:grid-cols-[1fr_300px] lg:grid-rows-1 lg:content-center lg:py-8">
      <div key={i} className="ticket slide-in flex min-h-0 flex-col p-4 short:p-3 sm:p-7 flat:p-3 lg:self-center">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary-foreground" style={{ background: color }}>{sum ? tr("Calcul", "Maths") : categoryLabel(q.category)}</span>
          <Progress index={i} items={room.questions} mine={mine} />
        </div>
        <div className="flex min-h-0 flex-1 overflow-y-auto py-4 short:py-2 sm:py-6 flat:py-1">
          <h2 data-testid="text-question" className={`my-auto font-display font-extrabold leading-tight ${sum ? "w-full text-center text-[clamp(2.4rem,12vw,5rem)] tabular-nums flat:text-4xl" : text.length > 95 ? "text-[clamp(1.1rem,4.6vw,1.9rem)] short:text-base flat:text-xl" : "text-[clamp(1.4rem,5.6vw,2.4rem)] short:text-xl flat:text-xl"}`}>{text}</h2>
        </div>
        <div className="mb-3 short:mb-2">{timer("bg-muted")}</div>
        <div className={`grid gap-2.5 short:gap-2 sm:grid-cols-2 sm:gap-3 flat:gap-2 ${sum ? "grid-cols-2" : ""}`}>
          {q.options.map((o, n) => (
            <button key={n} data-testid={`button-answer-${n}`} disabled={chosen !== undefined} onClick={() => pick(n)}
              className={`btn-arcade min-h-14 rounded-2xl px-3 py-2 leading-tight short:min-h-12 short:py-1 sm:min-h-16 flat:min-h-11 ${sum ? "text-2xl tabular-nums" : "justify-start text-left"} ${look(n)}`}>
              <span className={`h-8 w-8 shrink-0 place-items-center rounded-full bg-foreground font-mono text-base text-background ${sum ? "hidden lg:grid" : "grid"}`}>{LETTERS[n]}</span>
              <span>{o}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-center text-sm text-muted-foreground short:hidden" data-testid="status-answer">
          {chosen !== undefined ? tr("Réponse verrouillée, verdict à la fin du chrono.", "Answer locked in, verdict when the timer ends.") : <><span className="hidden lg:inline">{tr("Touches 1-4 ou A-D. ", "Keys 1-4 or A-D. ")}</span>{tr("Plus vite = plus de points, jusqu’à 1000.", "Faster = more points, up to 1,000.")}</>}
        </p>
      </div>
      <aside key={`verdict-${prev?.correct !== undefined ? i : "wait"}`} className={`ticket slide-in min-h-[92px] p-3 text-sm short:min-h-0 short:py-1.5 lg:self-center lg:p-5 ${prev?.correct === undefined ? "hidden lg:block" : ""}`} aria-live="polite">
        {prev?.correct !== undefined ? (
          <>
            <p className={`flex items-center gap-2 font-bold ${right ? "text-emerald-700" : "text-primary"}`}>
              {right ? <Check size={18} className="shrink-0" /> : <X size={18} className="shrink-0" />}
              <span>{verdict} : {prev.name ?? prev.options[prev.correct]}</span>
            </p>
            {!sum && <p className="mt-2 hidden font-semibold lg:block">{prev.text}</p>}
            {prev.explanation && <p className="mt-1 line-clamp-2 text-muted-foreground short:line-clamp-1 flat:hidden lg:line-clamp-none">{prev.explanation}</p>}
          </>
        ) : <p className="text-muted-foreground">{tr("La bonne réponse s’affiche ici après chaque question.", "The right answer appears here after each question.")}</p>}
        {!sum && <p className="mt-4 hidden font-mono text-[11px] uppercase opacity-60 lg:block">Source : {game === "quiz" && room.quizSource === "ai" ? tr("IA · OpenAI", "AI · OpenAI") : tr("Réserve Défi Quatre", "Défi Quatre reserve")}</p>}
      </aside>
    </div>
  );
}
