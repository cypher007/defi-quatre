import { memoryPairs, puzzleSide, type Settings } from "@workspace/game-rules";
import { bankQuiz, citizenQuiz, shuffle } from "./game-bank";
import { pickDishes } from "./game-dishes";
import { pickFlags } from "./game-flags";
import { pickPhotos, pickPuzzle } from "./game-puzzles";
import { pickSums, pickWords } from "./game-words";
import type { Question, Room } from "./game-types";

/** Everything a room will play, drawn for its settings. The quiz starts from the bank; the AI may replace it. */
export function buildContent(settings: Settings, recent: readonly string[]): Pick<Room, "sets" | "quizSource" | "puzzle" | "cards"> {
  const make: Partial<Record<string, () => Question[]>> = {
    quiz: () => bankQuiz(settings, recent), citizen: () => citizenQuiz(settings, recent), dishes: () => pickDishes(settings, recent),
    flags: () => pickFlags(settings, recent), math: () => pickSums(settings), words: () => pickWords(settings, recent),
  };
  const sets: Room["sets"] = {};
  for (const game of settings.games) { const fn = make[game]; if (fn) sets[game] = fn(); }
  const photos = settings.games.includes("memory") ? pickPhotos(memoryPairs(settings), settings) : [];
  return { sets, quizSource: "bank", puzzle: pickPuzzle(settings, puzzleSide(settings), recent), cards: shuffle([...photos, ...photos]) };
}
/** Ids of what a room shows, remembered so the next rooms bring something else. */
export const contentIds = (room: Room) => [
  ...Object.values(room.sets).flatMap((set) => set?.flatMap((q) => q.id ?? []) ?? []),
  ...(room.settings.games.includes("puzzle") ? [room.puzzle.id] : []),
];
/** Photos to load ahead of time, in playing order. */
export const preloadImages = (room: Room) => room.settings.games.flatMap((game) =>
  game === "puzzle" ? [room.puzzle.image] : game === "memory" ? [...new Set(room.cards)] : room.sets[game]?.flatMap((q) => q.image ?? []) ?? []);
