import { useEffect, useRef, useState } from "react";
import type { GameRoom, GamePlayer } from "@workspace/api-client-react";
import { useClock, type Act } from "@/hooks/use-game-room";
import { FruitLegend } from "@/components/stages/fruit-stage";
import { Confetti } from "@/components/confetti";
import { PLAYER_COLORS, STAGES, inviteLink } from "@/lib/game";
import { MAX_PLAYERS } from "@workspace/game-rules";
import { StageIcon, PigeonSvg } from "@/components/brand";
import { Check, Copy, Crown, Link2, LogOut, Play, RotateCcw, WifiOff, ArrowRight, Share2 } from "lucide-react";
import { sfx, celebrate } from "@/lib/sound";
import { RewardGifts } from "@/components/reward-gifts";

function Avatar({ name, i }: { name: string; i: number }) {
  return (
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-foreground font-display text-lg font-extrabold text-primary-foreground" style={{ background: PLAYER_COLORS[i % PLAYER_COLORS.length] }}>
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

export function Lobby({ room, me, act, onLeave }: { room: GameRoom; me: GamePlayer; act: Act; onLeave: () => void }) {
  const isHost = room.hostId === me.id;
  const allReady = room.players.length > 0 && room.players.every((p) => p.ready && p.connected);
  const [copied, setCopied] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const autoReady = useRef(false);

  useEffect(() => {
    if (room.solo && !me.ready && !autoReady.current) {
      autoReady.current = true;
      void act({ action: "ready", ready: true });
    }
  }, [room.solo, me.ready, act]);

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied("err");
    }
  };

  const share = async () => {
    const url = inviteLink(room.code);
    try {
      await navigator.share({ title: "Défi Quatre", text: `Rejoins-moi sur Défi Quatre, salon ${room.code} !`, url });
    } catch (err) {
      if ((err as Error).name !== "AbortError") await copy(url, "link");
    }
  };

  const start = async () => {
    setBusy(true);
    if (!me.ready) await act({ action: "ready", ready: true });
    await act({ action: "start" });
    setBusy(false);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
      <section className="ticket rise p-6">
        <p className="font-mono text-xs uppercase tracking-widest opacity-60">{room.solo ? "Entraînement solo" : "Salon"}</p>
        {!room.solo && (
          <>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <span data-testid="text-room-code" className="font-mono text-5xl font-bold tracking-[0.2em] sm:text-6xl">{room.code}</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {"share" in navigator && <button data-testid="button-share" onClick={share} className="btn-arcade bg-primary py-2 text-sm text-primary-foreground"><Share2 size={16} /> Inviter</button>}
              <button data-testid="button-copy-code" onClick={() => copy(room.code, "code")} className="btn-arcade bg-card py-2 text-sm">
                {copied === "code" ? <Check size={16} /> : <Copy size={16} />} Code
              </button>
              <button data-testid="button-copy-link" onClick={() => copy(inviteLink(room.code), "link")} className="btn-arcade bg-accent py-2 text-sm">
                {copied === "link" ? <Check size={16} /> : <Link2 size={16} />} Lien d'invitation
              </button>
            </div>
            {copied === "err" && <p className="mt-2 text-sm text-destructive">Copie impossible, notez le code à la main.</p>}
          </>
        )}
        {room.solo && <h2 className="mt-2 font-display text-4xl font-extrabold">Vous contre le chrono</h2>}
        <ol className={`mt-6 space-y-3 ${room.solo ? "" : "hidden lg:block"}`}>
          {STAGES.map((s, i) => (
            <li key={i} className="flex items-center gap-3">
              <StageIcon stage={i} size={36} />
              <div>
                <p className="font-bold">{i + 1}. {s.name} <span className="font-mono text-xs opacity-60">{s.duration}s</span></p>
                <p className="text-sm text-muted-foreground">{s.tagline}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={`ticket rise p-6 lg:order-none ${room.solo ? "order-first" : ""}`} style={{ animationDelay: "80ms" }}>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold">Joueurs {room.players.length}/{MAX_PLAYERS}</h2>
          <button data-testid="button-leave" onClick={onLeave} className="focus-ring flex items-center gap-1 rounded-full px-3 py-1 text-sm hover:bg-muted"><LogOut size={14} /> Quitter</button>
        </div>
        <ul className="mt-4 space-y-2">
          {room.players.map((p, i) => (
            <li key={p.id} data-testid={`row-player-${p.id}`} className="pop-in flex items-center gap-3 rounded-2xl border-2 border-foreground bg-background p-2 pr-3">
              <Avatar name={p.nickname} i={i} />
              <span className="flex-1 truncate font-semibold">{p.nickname}{p.id === me.id && <span className="ml-1 text-xs opacity-60">(vous)</span>}</span>
              {room.hostId === p.id && <Crown size={16} aria-label="hôte" />}
              {!p.connected && <WifiOff size={14} aria-label="déconnecté" />}
              <span className={`rounded-full border-2 border-foreground px-2 py-0.5 text-xs font-bold ${p.ready ? "bg-secondary text-secondary-foreground" : "bg-muted"}`}>{p.ready ? "Prêt" : "Pas prêt"}</span>
            </li>
          ))}
          {!room.solo && room.players.length < MAX_PLAYERS && (
            <li className="flex h-[60px] items-center justify-center rounded-2xl border-2 border-dashed border-foreground/30 px-3 text-center text-sm text-muted-foreground">
              {MAX_PLAYERS - room.players.length} {MAX_PLAYERS - room.players.length > 1 ? "places libres" : "place libre"}, envoyez le lien
            </li>
          )}
        </ul>
        <div className="mt-6 flex flex-wrap gap-3">
          {!room.solo && (
            <button data-testid="button-ready" onClick={() => act({ action: "ready", ready: !me.ready })} className={`btn-arcade ${me.ready ? "bg-card" : "bg-secondary text-secondary-foreground"}`}>
              {me.ready ? "Je ne suis plus prêt" : "Je suis prêt"}
            </button>
          )}
          {isHost ? (
            <button data-testid="button-start" disabled={busy || (!room.solo && !allReady)} onClick={start} className="btn-arcade flex-1 bg-primary text-lg text-primary-foreground">
              <Play size={18} /> Lancer le tournoi
            </button>
          ) : (
            <p className="self-center text-sm text-muted-foreground">L'hôte lance quand tout le monde est prêt.</p>
          )}
        </div>
        {isHost && !room.solo && !allReady && <p className="mt-2 text-sm text-muted-foreground">En attente que tous les joueurs soient prêts.</p>}
      </section>
    </div>
  );
}

export function Countdown({ room, getNow }: { room: GameRoom; getNow: () => number }) {
  const n = useClock(getNow, (now) => Math.max(1, Math.min(3, Math.ceil((room.startsAt - now) / 1000))));
  const s = STAGES[room.stage];
  useEffect(() => { sfx.tick(); }, [n]);
  return (
    <div className={`arena place-content-center items-center px-5 text-center ${room.stage === 0 ? "arena-wood text-white" : ""}`}>
      <span className="shrink-0 flat:hidden"><StageIcon stage={room.stage} size={72} /></span>
      <p className="mt-3 font-mono text-sm uppercase tracking-widest">Épreuve {room.stage + 1}/4</p>
      <h2 className="font-display text-4xl font-extrabold sm:text-6xl flat:text-3xl">{s.name}</h2>
      <p className="mt-2 max-w-md opacity-80">{s.tagline}</p>
      <div className="relative my-8 h-40 w-40 shrink-0 short:my-5 short:h-32 short:w-32 flat:my-3 flat:h-24 flat:w-24">
        <span key={n} aria-hidden className="ripple absolute inset-0 rounded-full" style={{ background: s.color }} />
        <div key={`n${n}`} className="slam absolute inset-0 grid place-items-center rounded-full border-[3px] border-foreground font-display text-8xl font-extrabold flat:text-6xl text-primary-foreground shadow-[0_8px_0_hsl(252_38%_15%)]" style={{ background: s.color }} data-testid="text-countdown">
          {n}
        </div>
      </div>
      {room.stage === 0 && <FruitLegend />}
    </div>
  );
}

/** Counts up to the score, so results feel earned. */
function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !value) { el.textContent = String(value); return; }
    let raf = 0;
    const start = performance.now();
    const loop = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - start) / 900));
      el.textContent = String(Math.round(value * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span ref={ref} className="tabular-nums" aria-label={String(value)}>{value}</span>;
}

function Podium({ rows, meId, field }: { rows: { p: GamePlayer; i: number; v: number }[]; meId: string; field: string }) {
  const max = Math.max(1, ...rows.map((r) => r.v));
  return (
    <ol className="space-y-3">
      {rows.map((r, rank) => (
        <li key={r.p.id} data-testid={`row-rank-${r.p.id}`} className="rise flex items-center gap-3" style={{ animationDelay: `${rank * 110}ms` }}>
          <span className="w-8 font-display text-3xl font-extrabold">{rank + 1}</span>
          <Avatar name={r.p.nickname} i={r.i} />
          <div className="flex-1">
            <div className="flex justify-between">
              <span className={`font-bold ${r.p.id === meId ? "underline decoration-accent decoration-4" : ""}`}>{r.p.nickname}</span>
              <span className="font-mono font-bold"><CountUp value={r.v} /> <span className="text-xs opacity-60">{field}</span></span>
            </div>
            <div className="mt-1 h-3 overflow-hidden rounded-full border-2 border-foreground bg-card">
              <div className="grow h-full origin-left" style={{ transform: `scaleX(${Math.max(0, r.v / max)})`, background: PLAYER_COLORS[r.i % PLAYER_COLORS.length] }} />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function StageResults({ room, me, act }: { room: GameRoom; me: GamePlayer; act: Act }) {
  const [busy, setBusy] = useState(false);
  const st = room.stage;
  const s = STAGES[st];
  const isHost = room.hostId === me.id;
  const rows = room.players.map((p, i) => ({ p, i, v: p.scores[st] ?? 0 })).sort((a, b) => b.v - a.v);
  const totals = room.players.map((p, i) => ({ p, i, v: p.total })).sort((a, b) => b.v - a.v);
  const quizReady = st !== 0 || room.quiz.length === 10;
  useEffect(() => { celebrate(`${room.code}:${room.startsAt}:stage:${st}`); }, [room.code, room.startsAt, st]);
  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <section className="ticket p-6">
        <div className="flex items-center gap-3">
          <StageIcon stage={st} size={48} />
          <div>
            <p className="font-mono text-xs uppercase tracking-widest opacity-60">Fin de l'épreuve {st + 1}/4</p>
            <h2 className="font-display text-3xl font-extrabold">{s.name}</h2>
          </div>
        </div>
        <div className="mt-6"><Podium rows={rows} meId={me.id} field="pts" /></div>
        <RewardGifts entries={rows.map(r => ({ id: r.p.id, nickname: r.p.nickname, score: r.v }))} viewerId={me.id} celebrationId={`${room.code}:${room.startsAt}:stage:${st}`} />
      </section>
      <section className="ticket flex flex-col p-6" style={{ background: s.color }}>
        <div className="rounded-2xl border-2 border-foreground bg-card p-4">
          <h3 className="font-display text-xl font-extrabold">Classement général</h3>
          <ol className="mt-2 space-y-1 font-mono text-sm">
            {totals.map((r, k) => <li key={r.p.id} className="flex justify-between"><span>{k + 1}. {r.p.nickname}</span><b>{r.v}</b></li>)}
          </ol>
        </div>
        <p className="mt-5 font-display text-2xl font-extrabold text-primary-foreground [text-shadow:2px_2px_0_hsl(252_38%_15%)]">{s.interlude}</p>
        <div className="sticky bottom-3 mt-auto pt-6 flat:static">
          {isHost ? (
            <button data-testid="button-next" disabled={busy} onClick={async () => {
              setBusy(true);
              await act({ action: "next" });
              setBusy(false);
            }} className="btn-arcade w-full bg-accent text-lg">
              {busy && !quizReady ? "Le quiz IA se termine…" : st < 3 ? <><span className="sm:hidden">Suite : {STAGES[st + 1].name}</span><span className="hidden sm:inline">Épreuve suivante : {STAGES[st + 1].name}</span></> : "Voir le podium final"} <ArrowRight size={18} />
            </button>
          ) : (
            <p className="rounded-full border-2 border-foreground bg-card px-4 py-3 text-center text-sm font-semibold">L'hôte lance la suite…</p>
          )}
        </div>
      </section>
    </div>
  );
}

/** Best solo total, kept on this device. */
function soloRecord(total: number | null) {
  if (total === null) return "";
  try {
    const best = Number(localStorage.getItem("defi4.best") ?? "0");
    if (total > best) localStorage.setItem("defi4.best", String(total));
    if (total > best) return best > 0 ? `Nouveau record ! L’ancien était de ${best} points.` : "Premier record posé. À battre la prochaine fois !";
    return `Votre record reste à ${best} points.`;
  } catch {
    return "Votre record à battre pour la prochaine fois.";
  }
}

export function FinalResults({ room, me, act, onLeave }: { room: GameRoom; me: GamePlayer; act: Act; onLeave: () => void }) {
  const [busy, setBusy] = useState(false);
  const isHost = room.hostId === me.id;
  const totals = room.players.map((p, i) => ({ p, i, v: p.total })).sort((a, b) => b.v - a.v);
  const winner = totals[0];
  const [record] = useState(() => soloRecord(room.solo ? me.total : null));
  useEffect(() => { celebrate(`${room.code}:${room.startsAt}:final`); }, [room.code, room.startsAt]);
  return (
    <div className="space-y-6">
      {(room.solo || winner?.p.id === me.id) && <Confetti pieces={180} />}
      <section className="ticket relative overflow-hidden bg-foreground bg-none p-8 text-center text-background">
        <div className="absolute -left-6 top-4 opacity-30 wobble"><PigeonSvg size={110} free /></div>
        <p className="font-mono text-xs uppercase tracking-widest opacity-70">Tournoi terminé</p>
        <h2 className="pop-in mt-2 font-display text-5xl font-extrabold sm:text-7xl" data-testid="text-winner">
          {room.solo ? <><CountUp value={winner?.v ?? 0} /> points</> : winner?.p.id === me.id ? "Victoire !" : `${winner?.p.nickname} l'emporte`}
        </h2>
        <p className="mt-2 opacity-80">{room.solo ? record : "Les quatre épreuves ont parlé."}</p>
      </section>
      <section className="ticket overflow-x-auto p-4 sm:p-6">
        <table className="w-full text-left text-xs sm:text-base">
          <thead className="font-mono text-xs uppercase opacity-60">
            <tr><th className="pb-2">#</th><th>Joueur</th>{STAGES.map((s) => <th key={s.short} className="text-right"><span className="hidden sm:inline">{s.short}</span><span className="inline-block sm:hidden" aria-label={s.short}><StageIcon stage={STAGES.indexOf(s)} size={22} /></span></th>)}<th className="text-right">Total</th></tr>
          </thead>
          <tbody>
            {totals.map((r, k) => (
              <tr key={r.p.id} className={`rise border-t-2 border-foreground/10 ${r.p.id === me.id ? "bg-accent/40" : ""}`} style={{ animationDelay: `${k * 100}ms` }}>
                <td className="py-3 font-display text-2xl font-extrabold">{k + 1}</td>
                <td className="max-w-[6.5rem] truncate font-bold sm:max-w-none">{r.p.nickname}</td>
                {r.p.scores.map((v, j) => <td key={j} className="text-right font-mono">{v}</td>)}
                <td className="text-right font-mono text-sm font-bold sm:text-lg">{r.v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <RewardGifts entries={totals.map(r => ({ id: r.p.id, nickname: r.p.nickname, score: r.v }))} viewerId={me.id} celebrationId={`${room.code}:${room.startsAt}:final`} />
      <div className="flex flex-wrap justify-center gap-3">
        {isHost ? (
          <button data-testid="button-replay" disabled={busy} onClick={async () => {
            setBusy(true);
            await act({ action: "replay" });
            setBusy(false);
          }} className="btn-arcade bg-primary text-lg text-primary-foreground">
            <RotateCcw size={18} className={busy ? "animate-spin" : ""} /> {room.solo ? "Rejouer" : "Revanche"}
          </button>
        ) : (
          <p className="self-center text-sm text-muted-foreground">L'hôte peut lancer la revanche.</p>
        )}
        <button data-testid="button-quit" onClick={onLeave} className="btn-arcade bg-card"><LogOut size={18} /> Retour à l'accueil</button>
      </div>
    </div>
  );
}
