import { tr } from "./i18n";
export type GiftEntry = { id: string; nickname: string; score: number };
export type VirtualGift = { player: GiftEntry; rank: number; title: string; description: string };

/** Gifts follow the finished leaderboard, never alter the competition's scores. */
export function getVirtualGifts(entries: readonly GiftEntry[]): VirtualGift[] {
  const count = entries.length >= 4 ? 2 : entries.length === 2 ? 1 : 0;
  return [...entries].sort((a, b) => b.score - a.score).slice(0, count).map((player, i) => ({
    player,
    rank: i + 1,
    title: i === 0 ? tr("Trophée Champion", "Champion’s Trophy") : tr("Cristal du podium", "Podium Crystal"),
    description: i === 0 ? tr("Un trophée doré pour la première place.", "A golden trophy for first place.") : tr("Un cristal lumineux pour la deuxième place.", "A glowing crystal for second place."),
  }));
}
