import { useEffect, useRef, useState } from "react";
import { CountdownBar } from "@/components/scoreboard";
import { useQuestions, type StageProps } from "@/hooks/use-questions";
import { gameInfo } from "@/lib/game";
import { tr } from "@/lib/i18n";
import { sfx } from "@/lib/sound";
import { Progress } from "./choice-stage";
import { Check, Delete, Shuffle, X } from "lucide-react";

export function WordsStage(props: StageProps) {
  const round = useQuestions(props);
  return <Word key={round.i} {...props} round={round} />;
}

/** One word. Letters are followed by position, as a word can hold the same letter twice. */
function Word({ room, me, act, getNow, round }: StageProps & { round: ReturnType<typeof useQuestions> }) {
  const { i, count, from, to, seconds, question: q, prev, right, mine, chosen } = round;
  const letters = q?.letters ?? "", { color } = gameInfo("words");
  const [order, setOrder] = useState(() => [...letters].map((_, n) => n));
  const [placed, setPlaced] = useState<number[]>([]);
  const [wrong, setWrong] = useState(0);
  const busy = useRef(false);
  const found = chosen !== undefined, hurry = seconds <= 3;

  const put = (n: number) => {
    if (found || busy.current || placed.includes(n)) return;
    const next = [...placed, n];
    setPlaced(next);
    sfx.lift();
    if (next.length < letters.length) return;
    busy.current = true;
    void act({ action: "spell", question: i, text: next.map((k) => letters[k]).join("") }, { silent: true }).then((updated) => {
      busy.current = false;
      if ((updated?.players.find((p) => p.id === me.id)?.picks[i] ?? -1) >= 0) return sfx.good();
      sfx.bad();
      setWrong((w) => w + 1);
      setPlaced([]);
    });
  };
  const back = () => { if (!busy.current && !found) setPlaced((p) => p.slice(0, -1)); };
  const keys = useRef({ put, back });
  keys.current = { put, back };
  const state = useRef({ placed, letters });
  state.current = { placed, letters };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Backspace") { e.preventDefault(); keys.current.back(); return; }
      if (e.repeat || e.key.length !== 1) return;
      const letter = e.key.normalize("NFD")[0]!.toUpperCase(), s = state.current;
      const n = [...s.letters].findIndex((l, k) => l === letter && !s.placed.includes(k));
      if (n >= 0) keys.current.put(n);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!q) return <div className="ticket m-3 h-64 animate-pulse p-6">{tr("Chargement…", "Loading…")}</div>;
  const size = { width: `min(${Math.floor(92 / Math.max(6, letters.length))}%, 4.5rem)` };
  return (
    <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col justify-center gap-3 p-3 short:gap-2 flat:py-1.5">
      <p aria-live="polite" className={`mx-auto flex min-h-9 w-fit max-w-full items-center gap-2 rounded-full border-2 border-foreground bg-card px-3 py-1 text-sm font-semibold flat:hidden ${prev?.correct === undefined ? "invisible" : "slide-in"}`}>
        {right ? <Check size={18} className="shrink-0 text-emerald-700" /> : <X size={18} className="shrink-0 text-primary" />}
        <span className="truncate">{right ? tr("Trouvé", "Found") : tr("C’était", "It was")} : <b>{prev?.name}</b></span>
      </p>
      <div className="ticket slide-in p-4 short:p-3 sm:p-8 flat:p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary-foreground" style={{ background: color }} data-testid="text-hint">{tr("Thème", "Theme")} : {q.category}</span>
          <Progress index={i} items={room.questions} mine={mine} />
        </div>
        <div key={wrong} className={`mt-6 flex justify-center gap-1 short:mt-4 sm:gap-2 flat:mt-2 ${wrong ? "shake" : ""}`} aria-label={tr("Votre mot", "Your word")} data-testid="text-word">
          {[...letters].map((_, n) => (
            <span key={n} style={size} className={`grid aspect-square place-items-center rounded-xl border-[2.5px] border-foreground font-display text-2xl font-extrabold sm:text-4xl flat:h-10 flat:aspect-auto ${found ? "bg-emerald-400" : placed[n] !== undefined ? "bg-accent" : "border-dashed bg-muted opacity-60"}`}>
              {placed[n] !== undefined ? letters[placed[n]!] : ""}
            </span>
          ))}
        </div>
        <div className="my-5 flex items-center gap-3 short:my-3 flat:my-2">
          <CountdownBar from={from} to={to} getNow={getNow} color={hurry ? "hsl(var(--destructive))" : color} className="h-3 flex-1 bg-muted" />
          <span className={`w-20 whitespace-nowrap text-right font-mono text-sm tabular-nums ${hurry ? "font-bold text-destructive" : ""}`} data-testid="text-question-timer">{i + 1}/{count} · {seconds}s</span>
        </div>
        <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
          {order.map((n) => (
            <button key={n} type="button" data-testid={`letter-${n}`} data-letter={letters[n]} disabled={found || placed.includes(n)} onClick={() => put(n)}
              className="btn-arcade h-14 w-[17%] max-w-16 rounded-2xl bg-card p-0 font-display text-2xl font-extrabold disabled:opacity-25 short:h-12 flat:h-11 flat:w-14">{letters[n]}</button>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-center gap-3 short:mt-3 flat:mt-2">
          {found ? <p className="flex h-11 items-center font-bold text-emerald-700" role="status" data-testid="status-found">{tr("Trouvé ! Mot suivant à la fin du chrono.", "Found! Next word when the timer ends.")}</p> : <>
            <button type="button" onClick={back} disabled={!placed.length} data-testid="button-erase" className="btn-arcade h-11 bg-card px-4 py-1 text-sm"><Delete size={18} /> {tr("Effacer", "Erase")}</button>
            <button type="button" onClick={() => setOrder((o) => [...o].sort(() => Math.random() - 0.5))} className="btn-arcade h-11 bg-card px-4 py-1 text-sm"><Shuffle size={18} /> {tr("Mélanger", "Shuffle")}</button>
          </>}
        </div>
      </div>
    </div>
  );
}
