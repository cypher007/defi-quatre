import { BADGES, GAME_IDS, type BadgeId } from "@workspace/game-rules";

export interface Stats { played: number; wins: number; bestTotal: number; bestRun: number; fastestPuzzleMs?: number; hard: boolean; bestByGame: { game: string; score: number }[] }
const RULES: Record<BadgeId, (s: Stats) => boolean> = {
  first: (s) => s.played >= 1, ten: (s) => s.played >= 10, fifty: (s) => s.played >= 50,
  win: (s) => s.wins >= 1, wins5: (s) => s.wins >= 5,
  streak5: (s) => s.bestRun >= 5, streak10: (s) => s.bestRun >= 10,
  puzzle15: (s) => s.fastestPuzzleMs !== undefined && s.fastestPuzzleMs < 15000,
  score10k: (s) => s.bestTotal >= 10000, score20k: (s) => s.bestTotal >= 20000,
  explorer: (s) => GAME_IDS.every((id) => s.bestByGame.some((g) => g.game === id)),
  citizen: (s) => s.bestByGame.some((g) => g.game === "citizen" && g.score >= 6000),
  hard: (s) => s.hard,
};
export const earnedBadges = (s: Stats) => BADGES.filter((b) => RULES[b.id](s)).map((b) => b.id as string);
