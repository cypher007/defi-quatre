import type { GameRoom } from "@workspace/api-client-react";
import { PLAYER_COLORS } from "@/lib/game";
import { WifiOff } from "lucide-react";

export function MiniScoreboard({ room, meId, stage }: { room: GameRoom; meId: string; stage: number }) {
  const sorted = room.players.map((p, i) => ({ p, i })).sort((a, b) => b.p.total - a.p.total);
  return (
    <ol className="flex flex-wrap gap-2" data-testid="list-scoreboard">
      {sorted.map(({ p, i }) => (
        <li
          key={p.id}
          data-testid={`score-player-${p.id}`}
          className={`flex items-center gap-2 rounded-full border-2 border-foreground px-3 py-1 text-sm ${p.id === meId ? "bg-accent" : "bg-card"}`}
        >
          <span className="h-3 w-3 rounded-full border border-foreground" style={{ background: PLAYER_COLORS[i % 4] }} />
          <span className="max-w-[7rem] truncate font-semibold">{p.nickname}</span>
          {!p.connected && <WifiOff size={12} aria-label="déconnecté" />}
          <span className="font-mono text-xs opacity-70">+{p.scores[stage] ?? 0}</span>
          <span className="font-mono font-bold">{p.total}</span>
        </li>
      ))}
    </ol>
  );
}

export function TimerBar({ remaining, total, color }: { remaining: number; total: number; color: string }) {
  const pct = Math.max(0, Math.min(1, remaining / total));
  return (
    <div className="flex items-center gap-3">
      <div className="h-4 flex-1 overflow-hidden rounded-full border-2 border-foreground bg-card">
        <div className="h-full origin-left transition-transform duration-100 ease-linear" style={{ transform: `scaleX(${pct})`, background: color }} />
      </div>
      <span data-testid="text-timer" className={`w-14 text-right font-mono text-lg font-bold ${remaining < 6 ? "text-primary" : ""}`}>
        {Math.ceil(Math.max(0, remaining))}s
      </span>
    </div>
  );
}
