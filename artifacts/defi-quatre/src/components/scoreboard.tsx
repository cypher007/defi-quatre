import { useEffect, useRef } from "react";
import type { GameRoom } from "@workspace/api-client-react";
import { isTimed } from "@workspace/game-rules";
import { PLAYER_COLORS, gameInfo, gameOf } from "@/lib/game";
import { tr } from "@/lib/i18n";
import { useClock } from "@/hooks/use-game-room";
import { sfx } from "@/lib/sound";
import { SoundToggle, StageIcon } from "@/components/brand";
import { WifiOff } from "lucide-react";

export function MiniScoreboard({ room, meId }: { room: GameRoom; meId: string }) {
  const sorted = room.players.map((p, i) => ({ p, i })).sort((a, b) => b.p.total - a.p.total);
  // Keep the game visible on phones: with a big room, show the top three and yourself.
  const shown = sorted.map((entry, rank) => ({ ...entry, rank })).filter(({ p, rank }) => sorted.length <= 4 || rank < 3 || p.id === meId);
  // During questions, a check shows who has already answered.
  const answered = (p: GameRoom["players"][number]) =>
    room.phase === "playing" && isTimed(gameOf(room)) && (p.picks[room.questionIndex] ?? -1) >= 0;
  return (
    <ol className="no-scrollbar flex gap-1.5 overflow-x-auto" data-testid="list-scoreboard">
      {shown.map(({ p, i, rank }) => (
        <li
          key={p.id}
          data-testid={`score-player-${p.id}`}
          className={`flex shrink-0 items-center gap-1.5 rounded-full border-2 border-foreground px-2.5 py-0.5 text-xs text-foreground sm:text-sm ${p.id === meId ? "bg-accent" : "bg-card"}`}
        >
          <span className="h-2.5 w-2.5 rounded-full border border-foreground" style={{ background: PLAYER_COLORS[i % PLAYER_COLORS.length] }} />
          {sorted.length > 4 && <span className="font-mono text-xs">{rank + 1}.</span>}
          <span className="max-w-[6rem] truncate font-semibold">{p.nickname}</span>
          {!p.connected && <WifiOff size={12} aria-label={tr("déconnecté", "disconnected")} />}
          {answered(p) && <span aria-label={tr("a répondu", "has answered")}>✓</span>}
          <span className="font-mono font-bold tabular-nums">{p.total}</span>
        </li>
      ))}
    </ol>
  );
}

/** Linear countdown run by the compositor: no React render per frame. */
export function CountdownBar({ from, to, getNow, className = "", color }: { from: number; to: number; getNow: () => number; className?: string; color: string }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const total = to - from, left = Math.max(0, to - getNow());
    const animation = bar.current?.animate([{ transform: `scaleX(${Math.min(1, left / total)})` }, { transform: "scaleX(0)" }], { duration: Math.max(1, left), fill: "forwards" });
    return () => animation?.cancel();
  }, [from, to, getNow]);
  return (
    <div className={`overflow-hidden rounded-full ${className}`}>
      <div ref={bar} className="h-full w-full origin-left" style={{ background: color }} />
    </div>
  );
}

/** Everything needed during a round, in one line. */
export function Hud({ room, meId, score, total, getNow, overlay }: { room: GameRoom; meId: string; score: number; total: number; getNow: () => number; overlay: boolean }) {
  const game = gameOf(room), stage = gameInfo(game);
  const seconds = useClock(getNow, (now) => Math.max(0, Math.ceil((room.endsAt - now) / 1000)));
  const hurry = seconds <= 5;
  useEffect(() => { if (hurry && seconds > 0) sfx.hurry(); }, [hurry, seconds]);
  return (
    <header className={`pointer-events-none z-10 shrink-0 px-3 pt-[max(.6rem,env(safe-area-inset-top))] ${overlay ? "absolute inset-x-0 top-0" : ""}`}>
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center gap-2">
          <div className="hud flex min-w-0 items-center gap-2 pl-1.5 pr-3">
            <StageIcon game={game} size={28} />
            <h1 className="hidden truncate font-display text-base font-extrabold sm:block">{stage.name}</h1>
            <span className="font-mono text-xs opacity-70">{room.stage + 1}/4</span>
          </div>
          <div className="hud px-3" aria-label={tr("Votre score", "Your score")}>
            <b key={score} className="bump inline-block font-mono text-lg tabular-nums" data-testid="text-my-stage-score">{score}</b>
            <span className="ml-1 text-xs opacity-70">pts</span>
            <span className="ml-2 hidden text-xs opacity-70 sm:inline">total <b data-testid="text-my-total" className="tabular-nums">{total}</b></span>
          </div>
          <div className={`hud ml-auto px-3 ${hurry ? "hurry" : ""}`}>
            <span data-testid="text-timer" className="font-mono text-lg font-bold tabular-nums">{seconds}s</span>
          </div>
          <div className="pointer-events-auto"><SoundToggle /></div>
        </div>
        <CountdownBar key={room.stage} from={room.startsAt} to={room.endsAt} getNow={getNow} color={stage.color} className="mt-2 h-2.5 border-2 border-foreground bg-card" />
        {!room.solo && <div className="pointer-events-auto mt-2 flat:hidden"><MiniScoreboard room={room} meId={meId} /></div>}
      </div>
    </header>
  );
}
