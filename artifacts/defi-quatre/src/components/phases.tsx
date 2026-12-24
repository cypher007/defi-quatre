import { useEffect, useRef, useState } from "react";
import type { GameRoom, GamePlayer } from "@workspace/api-client-react";
import { useClock, type Act } from "@/hooks/use-game-room";
import { FruitLegend } from "@/components/stages/fruit-stage";
import { Confetti } from "@/components/confetti";
import { ScoreShare } from "@/components/score-share";
import { AccountResult } from "@/components/account-panel";
import { GamePicker } from "@/components/game-picker";
import { PLAYER_COLORS, gameInfo, gameOf, inviteLink, levelName } from "@/lib/game";
import { num, tr } from "@/lib/i18n";
import { isTimed, MAX_PLAYERS, type Settings } from "@workspace/game-rules";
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
  const [choosing, setChoosing] = useState(false);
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
      await navigator.share({ title: "Défi Quatre", text: tr(`Rejoins-moi sur Défi Quatre, salon ${room.code} !`, `Join me on Défi Quatre, room ${room.code}!`), url });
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
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.15fr] lg:gap-6">
      <section className="ticket rise p-4 sm:p-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest opacity-70">{room.solo ? tr("Partie en solo", "Solo game") : tr("Salon", "Room")}</p>
            {room.solo ? <h1 className="mt-1 font-display text-3xl font-extrabold sm:text-4xl">{tr("Vous contre le chrono", "You against the clock")}</h1>
              : <h1 data-testid="text-room-code" className="mt-1 font-mono text-4xl font-bold tracking-[0.2em] sm:text-6xl">{room.code}</h1>}
          </div>
          <button data-testid="button-leave" onClick={onLeave} className="focus-ring flex min-h-10 shrink-0 items-center gap-1 rounded-full px-3 text-sm hover:bg-muted"><LogOut size={14} /> {tr("Quitter", "Leave")}</button>
        </div>
        {!room.solo && (
          <>
            <div className="mt-4 flex flex-wrap gap-2">
              {"share" in navigator && <button data-testid="button-share" onClick={share} className="btn-arcade bg-primary py-2 text-sm text-primary-foreground"><Share2 size={16} /> {tr("Inviter", "Invite")}</button>}
              <button data-testid="button-copy-code" onClick={() => copy(room.code, "code")} className="btn-arcade bg-card py-2 text-sm">
                {copied === "code" ? <Check size={16} /> : <Copy size={16} />} Code
              </button>
              <button data-testid="button-copy-link" onClick={() => copy(inviteLink(room.code), "link")} className="btn-arcade bg-accent py-2 text-sm">
                {copied === "link" ? <Check size={16} /> : <Link2 size={16} />} {tr("Lien d’invitation", "Invite link")}
              </button>
            </div>
            {copied === "err" && <p className="mt-2 text-sm text-destructive">{tr("Copie impossible, notez le code à la main.", "Copying failed, please write the code down.")}</p>}
            <h2 className="mt-6 font-display text-2xl font-extrabold">{tr("Joueurs", "Players")} {room.players.length}/{MAX_PLAYERS}</h2>
            <ul className="mt-3 space-y-2">
              {room.players.map((p, i) => (
                <li key={p.id} data-testid={`row-player-${p.id}`} className="pop-in flex items-center gap-3 rounded-2xl border-2 border-foreground bg-background p-2 pr-3">
                  <Avatar name={p.nickname} i={i} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{p.nickname}{p.id === me.id && <span className="ml-1 text-xs opacity-70">({tr("vous", "you")})</span>}</span>
                  {room.hostId === p.id && <Crown size={16} aria-label={tr("hôte", "host")} />}
                  {!p.connected && <WifiOff size={14} aria-label={tr("déconnecté", "disconnected")} />}
                  <span className={`rounded-full border-2 border-foreground px-2 py-0.5 text-xs font-bold ${p.ready ? "bg-secondary text-secondary-foreground" : "bg-muted"}`}>{p.ready ? tr("Prêt", "Ready") : tr("Pas prêt", "Not ready")}</span>
                </li>
              ))}
              {room.players.length < MAX_PLAYERS && (
                <li className="flex h-12 items-center justify-center rounded-2xl border-2 border-dashed border-foreground/30 px-3 text-center text-sm text-muted-foreground">
                  {MAX_PLAYERS - room.players.length} {MAX_PLAYERS - room.players.length > 1 ? tr("places libres, envoyez le lien", "free seats, send the link") : tr("place libre, envoyez le lien", "free seat, send the link")}
                </li>
              )}
            </ul>
          </>
        )}
      </section>
      <GamePicker room={room} isHost={isHost} act={act} onPending={setChoosing} />
      {/* Always within reach of the thumb, however long the page is. */}
      <div className="sticky bottom-3 z-10 flex flex-col gap-2 rounded-3xl border-[2.5px] border-foreground bg-card/95 p-3 pb-4 shadow-[0_5px_0_hsl(var(--ink))] sm:flex-row sm:items-center lg:col-span-2">
        {!room.solo && <p className="flex-1 text-center text-sm font-semibold sm:text-left" role="status">{!isHost ? (me.ready ? tr("L’hôte lance quand tout le monde est prêt.", "The host starts when everyone is ready.") : tr("Dites à l’hôte que vous êtes prêt.", "Let the host know you are ready.")) : choosing ? tr("Choisissez quatre jeux pour lancer.", "Pick four games to start.") : allReady ? tr("Tout le monde est prêt !", "Everyone is ready!") : tr("En attente que tous les joueurs soient prêts.", "Waiting for every player to be ready.")}</p>}
        <div className="flex flex-1 gap-3">
          {!room.solo && (
            <button data-testid="button-ready" onClick={() => act({ action: "ready", ready: !me.ready })} className={`btn-arcade flex-1 px-3 ${me.ready ? "bg-card" : "bg-secondary text-secondary-foreground"}`}>
              {me.ready ? tr("Plus prêt", "Not ready") : tr("Je suis prêt", "I’m ready")}
            </button>
          )}
          {isHost && (
            <button data-testid="button-start" disabled={busy || choosing || (!room.solo && !allReady)} onClick={start} className="btn-arcade flex-[1.4] bg-primary px-3 text-lg text-primary-foreground">
              <Play size={18} className="shrink-0" /> {room.solo ? tr("Lancer le tournoi", "Start the tournament") : tr("Lancer", "Start")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function Countdown({ room, getNow }: { room: GameRoom; getNow: () => number }) {
  const n = useClock(getNow, (now) => Math.max(1, Math.min(3, Math.ceil((room.startsAt - now) / 1000))));
  const game = gameOf(room), s = gameInfo(game, room.settings as Settings);
  useEffect(() => { sfx.tick(); }, [n]);
  return (
    <div className={`arena place-content-center items-center px-5 text-center ${game === "fruits" ? "arena-wood text-white" : ""}`}>
      <span className="shrink-0 flat:hidden"><StageIcon game={game} size={72} /></span>
      <p className="mt-3 font-mono text-sm uppercase tracking-widest">{tr("Épreuve", "Round")} {room.stage + 1}/4</p>
      <h2 className="font-display text-4xl font-extrabold sm:text-6xl flat:text-3xl">{s.name}</h2>
      <p className="mt-2 max-w-md opacity-80">{s.tagline}</p>
      <div className="relative my-8 h-40 w-40 shrink-0 short:my-5 short:h-32 short:w-32 flat:my-3 flat:h-24 flat:w-24">
        <span key={n} aria-hidden className="ripple absolute inset-0 rounded-full" style={{ background: s.color }} />
        <div key={`n${n}`} className="slam absolute inset-0 grid place-items-center rounded-full border-[3px] border-foreground font-display text-8xl font-extrabold flat:text-6xl text-primary-foreground shadow-[0_8px_0_hsl(252_38%_15%)]" style={{ background: s.color }} data-testid="text-countdown">
          {n}
        </div>
      </div>
      {game === "fruits" && <div className="w-full max-w-xl"><FruitLegend /></div>}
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
  const game = gameOf(room), s = gameInfo(game), next = st < 3 ? gameInfo(room.settings.games[st + 1]!).name : "";
  const isHost = room.hostId === me.id;
  const rows = room.players.map((p, i) => ({ p, i, v: p.scores[st] ?? 0 })).sort((a, b) => b.v - a.v);
  const totals = room.players.map((p, i) => ({ p, i, v: p.total })).sort((a, b) => b.v - a.v);
  useEffect(() => { celebrate(`${room.code}:${room.startsAt}:stage:${st}`); }, [room.code, room.startsAt, st]);
  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <section className="ticket p-6">
        <div className="flex items-center gap-3">
          <StageIcon game={game} size={48} />
          <div>
            <p className="font-mono text-xs uppercase tracking-widest opacity-60">{tr("Fin de l’épreuve", "End of round")} {st + 1}/4</p>
            <h2 className="font-display text-3xl font-extrabold">{s.name}</h2>
          </div>
        </div>
        <div className="mt-6"><Podium rows={rows} meId={me.id} field="pts" /></div>
        <RewardGifts entries={rows.map(r => ({ id: r.p.id, nickname: r.p.nickname, score: r.v }))} viewerId={me.id} celebrationId={`${room.code}:${room.startsAt}:stage:${st}`} />
        {isTimed(game) && game !== "math" && (
          <details className="mt-4 rounded-2xl border-2 border-foreground bg-card p-3" data-testid="details-answers">
            <summary className="cursor-pointer font-bold">{tr("Revoir les réponses", "Review the answers")}</summary>
            <ol className="mt-2 list-decimal space-y-2 pl-6 text-sm">
              {room.questions.map((q, i) => <li key={i}>
                {q.text && <span>{q.text} </span>}<b>{q.name && q.name !== q.options[q.correct ?? 0] && game === "dishes" ? `${q.name} : ${q.options[q.correct ?? 0]}` : q.name ?? q.options[q.correct ?? 0]}</b>
                <span className="ml-1" aria-label={me.picks[i] === q.correct ? tr("trouvé", "correct") : tr("raté", "missed")}>{me.picks[i] === q.correct ? "✓" : "✗"}</span>
                {q.explanation && <span className="block text-muted-foreground">{q.explanation}</span>}
              </li>)}
            </ol>
          </details>
        )}
      </section>
      <section className="ticket flex flex-col p-6" style={{ background: s.color }}>
        <div className="rounded-2xl border-2 border-foreground bg-card p-4">
          <h3 className="font-display text-xl font-extrabold">{tr("Classement général", "Overall ranking")}</h3>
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
              {st < 3 ? `${tr("Suite", "Next")} : ${next}` : tr("Voir le podium final", "See the final podium")} <ArrowRight size={18} />
            </button>
          ) : (
            <p className="rounded-full border-2 border-foreground bg-card px-4 py-3 text-center text-sm font-semibold">{tr("L’hôte lance la suite…", "The host starts the next round…")}</p>
          )}
        </div>
      </section>
    </div>
  );
}

/** Best solo total, kept on this device for each level. */
function soloRecord(total: number, s: Settings) {
  const key = `defi4.best${s.difficulty === "normal" ? "" : `.${s.difficulty}`}${s.relaxed ? ".relaxed" : ""}`;
  try {
    const best = Number(localStorage.getItem(key) ?? "0");
    if (total > best) localStorage.setItem(key, String(total));
    if (total > best) return best > 0 ? tr(`Nouveau record ! L’ancien était de ${num(best)} points.`, `New record! The previous one was ${num(best)} points.`) : tr("Premier record posé. À battre la prochaine fois !", "First record set. Beat it next time!");
    return tr(`Votre record reste à ${num(best)} points.`, `Your record is still ${num(best)} points.`);
  } catch {
    return tr("Un score à battre pour la prochaine fois.", "A score to beat next time.");
  }
}

export function FinalResults({ room, me, act, onLeave }: { room: GameRoom; me: GamePlayer; act: Act; onLeave: () => void }) {
  const [busy, setBusy] = useState(false);
  const isHost = room.hostId === me.id;
  const totals = room.players.map((p, i) => ({ p, i, v: p.total })).sort((a, b) => b.v - a.v);
  const winner = totals[0], games = room.settings.games, rank = 1 + totals.filter((r) => r.v > me.total).length;
  const [record] = useState(() => (room.solo ? soloRecord(me.total, room.settings as Settings) : ""));
  useEffect(() => { celebrate(`${room.code}:${room.startsAt}:final`); }, [room.code, room.startsAt]);
  return (
    <div className="space-y-6">
      {(room.solo || winner?.p.id === me.id) && <Confetti pieces={180} />}
      <section className="ticket relative overflow-hidden bg-foreground bg-none p-8 text-center text-background">
        <div className="absolute -left-6 top-4 opacity-30 wobble"><PigeonSvg size={110} free /></div>
        <p className="font-mono text-xs uppercase tracking-widest opacity-70">{tr("Tournoi terminé", "Tournament over")} · {levelName(room.settings.difficulty)}</p>
        <h2 className="pop-in mt-2 font-display text-5xl font-extrabold sm:text-7xl" data-testid="text-winner">
          {room.solo ? <><CountUp value={winner?.v ?? 0} /> points</> : winner?.p.id === me.id ? tr("Victoire !", "Victory!") : tr(`${winner?.p.nickname} l’emporte`, `${winner?.p.nickname} wins`)}
        </h2>
        <p className="mt-2 opacity-80">{room.solo ? record : tr("Les quatre épreuves ont parlé.", "The four rounds have spoken.")}</p>
      </section>
      <section className="ticket overflow-x-auto p-4 sm:p-6">
        <table className="w-full text-left text-xs sm:text-base">
          <thead className="font-mono text-xs uppercase opacity-60">
            <tr><th className="pb-2">#</th><th>{tr("Joueur", "Player")}</th>{games.map((g) => { const { short } = gameInfo(g); return <th key={g} className="text-right"><span className="hidden sm:inline">{short}</span><span className="inline-block sm:hidden" aria-label={short}><StageIcon game={g} size={22} /></span></th>; })}<th className="text-right">Total</th></tr>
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
      <AccountResult total={me.total} />
      <ScoreShare card={{ nickname: me.nickname, total: me.total, scores: me.scores, settings: room.settings as Settings, rank, players: room.players.length }} />
      <div className="flex flex-wrap justify-center gap-3">
        {isHost ? (
          <button data-testid="button-replay" disabled={busy} onClick={async () => {
            setBusy(true);
            await act({ action: "replay" });
            setBusy(false);
          }} className="btn-arcade bg-primary text-lg text-primary-foreground">
            <RotateCcw size={18} className={busy ? "animate-spin" : ""} /> {room.solo ? tr("Rejouer", "Play again") : tr("Revanche", "Rematch")}
          </button>
        ) : (
          <p className="self-center text-sm text-muted-foreground">{tr("L’hôte peut lancer la revanche.", "The host can start a rematch.")}</p>
        )}
        <button data-testid="button-quit" onClick={onLeave} className="btn-arcade bg-card"><LogOut size={18} /> {tr("Retour à l’accueil", "Back to home")}</button>
      </div>
    </div>
  );
}
