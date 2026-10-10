export type GiftEntry = { id: string; nickname: string; score: number };
export type VirtualGift = { player: GiftEntry; rank: number; title: string; description: string };

/** Gifts follow the finished leaderboard, never alter the competition's scores. */
export function getVirtualGifts(entries: readonly GiftEntry[]): VirtualGift[] {
  const count = entries.length === 4 ? 2 : entries.length === 2 ? 1 : 0;
  return [...entries].sort((a, b) => b.score - a.score).slice(0, count).map((player, i) => ({
    player,
    rank: i + 1,
    title: i === 0 ? "Trophée Champion" : "Cristal du podium",
    description: i === 0 ? "Un trophée doré pour la première place." : "Un cristal lumineux pour la deuxième place.",
  }));
}
