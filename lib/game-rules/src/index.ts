/** Shared deterministic rules: the browser displays what the server scores. */
export const MAX_PLAYERS = 10;
export const ROOM_GAMES = 4;

export const GAME_IDS = ["fruits", "quiz", "dishes", "puzzle", "flags", "citizen", "math", "memory", "words"] as const;
export type GameId = typeof GAME_IDS[number];
export type Difficulty = "easy" | "normal" | "hard";
export type Edition = "world" | "africa";
export type Lang = "fr" | "en";
export type Settings = { games: GameId[]; difficulty: Difficulty; relaxed: boolean; edition: Edition; lang: Lang };
export const DEFAULT_SETTINGS: Settings = { games: ["fruits", "quiz", "dishes", "puzzle"], difficulty: "normal", relaxed: false, edition: "world", lang: "fr" };
export const validGames = (games: readonly string[]) =>
  games.length === ROOM_GAMES && new Set(games).size === ROOM_GAMES && games.every((g) => (GAME_IDS as readonly string[]).includes(g));

type Pace = Pick<Settings, "difficulty" | "relaxed">;
/** The relaxed option gives everyone 50% more time, at any level. */
export const paceOf = (s: Pace) => (s.relaxed ? 1.5 : 1);

/** Games made of timed questions: one shared slot per question. [easy, normal, hard] in ms. */
const SLOTS: Partial<Record<GameId, [number, number, number]>> = {
  quiz: [15000, 10000, 7000], citizen: [15000, 10000, 7000], dishes: [8000, 5000, 4000], flags: [8000, 5000, 4000],
  math: [10000, 7000, 5000], words: [18000, 12000, 9000],
};
const level = (s: Pace) => (s.difficulty === "easy" ? 0 : s.difficulty === "hard" ? 2 : 1);
export const isTimed = (game: GameId) => game in SLOTS;
export const slotMs = (game: GameId, s: Pace) => (SLOTS[game]?.[level(s)] ?? 0) * paceOf(s);
export const questionCount = (game: GameId) => (game === "words" ? 8 : isTimed(game) ? 10 : 0);
/** 100 points for a correct answer, plus up to 900 for speed. */
export const speedScore = (elapsed: number, slot: number) => 100 + Math.max(0, Math.round(900 * (1 - (elapsed % slot) / slot)));

// Fruits ---------------------------------------------------------------------
/** A cut is played on screen before it reaches the server: tolerate a slow network. */
export const FRUIT_GRACE = 400;
/** Longest flight of a fruit, from below the screen and back. */
export const fruitLife = (s: Pace) => [2200, 1800, 1500][level(s)]! * paceOf(s);
/**
 * Launch times (ms). Fruits come in waves that grow and tighten during the 35 s round.
 * The last fruit lands before the round ends, at every level.
 */
const WAVES = [1, 1, 2, 1, 2, 3, 1, 2, 3, 2, 3, 1, 4, 2, 3, 4, 1, 3, 4, 2, 5, 3, 5, 6];
export const FRUIT_LAUNCHES: readonly number[] = WAVES.flatMap((size, wave) => {
  const progress = wave / (WAVES.length - 1);
  const start = 250 + 32000 * (progress + 0.12 * progress * (1 - progress));
  return Array.from({ length: size }, (_, k) => Math.round(start + k * (150 - 40 * progress)));
});
export const FRUIT_COUNT = FRUIT_LAUNCHES.length;
export const fruitLaunch = (index: number, s: Pace) => (FRUIT_LAUNCHES[index] ?? NaN) * paceOf(s);
export const FRUIT_TYPES = [
  { kind: "banana", points: 100, radius: 1.05 },
  { kind: "apple", points: 50, radius: 1 },
  { kind: "grapes", points: 150, radius: .72 },
  { kind: "watermelon", points: 20, radius: 1.4 },
  { kind: "orange", points: 80, radius: .9 },
  { kind: "strawberry", points: 120, radius: .8 },
  { kind: "chili", points: -100, radius: .78 },
] as const;
/** Rare targets that replace an ordinary fruit: gold pays more, ice slows the others down. */
export const GOLD = { kind: "gold", points: 300, radius: .85 } as const;
export const ICE = { kind: "ice", points: 50, radius: 1 } as const;
export type FruitKind = typeof FRUIT_TYPES[number]["kind"];
export type TargetKind = FruitKind | "gold" | "ice";
/** Deterministic pseudo-random number in [0, 1), identical on every device. */
export function fruitNoise(index: number, seed: number, salt = 0) {
  let h = Math.imul(index + 1, 374761393) ^ Math.imul(seed + 7, 668265263) ^ Math.imul(salt + 13, 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** [first index, choices]: one special per window. The two ice windows are over 8 s apart. */
const GOLD_WINDOWS = [[16, 7], [38, 7], [54, 7]] as const, ICE_WINDOWS = [[9, 4], [30, 5]] as const;
const inWindow = (index: number, seed: number, windows: readonly (readonly [number, number])[], salt: number) =>
  windows.some(([from, size], w) => index === from + Math.floor(fruitNoise(w, seed, salt) * size));
/** Every run of seven holds each type once, in an order that cannot be memorised; specials replace some. */
export function fruitFor(index: number, seed: number): { kind: TargetKind; points: number; radius: number } {
  if (inWindow(index, seed, GOLD_WINDOWS, 21)) return GOLD;
  if (inWindow(index, seed, ICE_WINDOWS, 22)) return ICE;
  const size = FRUIT_TYPES.length, bag = Math.floor(index / size);
  const order = FRUIT_TYPES.map((_, i) => i);
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(fruitNoise(bag * size + i, seed, 1) * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return FRUIT_TYPES[order[index % size]!]!;
}
/**
 * Time as this player's fruits live it: half speed for 4 s after an ice fruit, then slightly faster
 * for 8 s so everyone finishes together. `frozen` holds the elapsed times of the ice cuts.
 */
export function fruitTime(elapsed: number, frozen: readonly number[]) {
  let lag = 0;
  for (const at of frozen) {
    const d = elapsed - at;
    if (d > 0 && d < 12000) lag += d < 4000 ? d / 2 : 2000 - (d - 4000) / 4;
  }
  return elapsed - lag;
}

// Puzzle ---------------------------------------------------------------------
export const puzzleSide = (s: Pace) => (s.difficulty === "hard" ? 4 : 3);
export const puzzleDuration = (s: Pace) => [60000, 45000, 75000][level(s)]! * paceOf(s);
export const PUZZLE_MAX_SCORE = 2000;
export const PUZZLE_MIN_SCORE = 200;
export function puzzleScore(elapsedMs: number, duration: number) {
  return Math.max(PUZZLE_MIN_SCORE, Math.round(PUZZLE_MAX_SCORE -
    Math.max(0, elapsedMs) / duration * (PUZZLE_MAX_SCORE - PUZZLE_MIN_SCORE)));
}

// Memory ---------------------------------------------------------------------
export const memoryPairs = (s: Pace) => [6, 8, 10][level(s)]!;
export const memoryDuration = (s: Pace) => [60000, 60000, 70000][level(s)]! * paceOf(s);
export const MEMORY_PAIR = 100, MEMORY_MISS = 15;
/** 100 per pair, 15 off per miss, and a speed bonus of 200 to 1200 once every pair is found. */
export function memoryScore(pairs: number, misses: number, finishedAt: number | null, duration: number) {
  const bonus = finishedAt === null ? 0 : Math.max(200, Math.round(1200 - 1000 * finishedAt / duration));
  return Math.max(0, pairs * MEMORY_PAIR - misses * MEMORY_MISS) + bonus;
}

export function stageDuration(game: GameId, s: Pace) {
  if (game === "fruits") return 35000 * paceOf(s);
  if (game === "puzzle") return puzzleDuration(s);
  if (game === "memory") return memoryDuration(s);
  return questionCount(game) * slotMs(game, s);
}

// Badges ---------------------------------------------------------------------
export const BADGES = [
  { id: "first", icon: "🎉", fr: ["Premier pas", "Terminer un tournoi"], en: ["First steps", "Finish a tournament"] },
  { id: "ten", icon: "🔥", fr: ["Habitué", "Terminer 10 tournois"], en: ["Regular", "Finish 10 tournaments"] },
  { id: "fifty", icon: "🏛️", fr: ["Légende", "Terminer 50 tournois"], en: ["Legend", "Finish 50 tournaments"] },
  { id: "win", icon: "🥇", fr: ["Première victoire", "Gagner un tournoi à plusieurs"], en: ["First win", "Win a multiplayer tournament"] },
  { id: "wins5", icon: "👑", fr: ["Champion", "Gagner 5 tournois à plusieurs"], en: ["Champion", "Win 5 multiplayer tournaments"] },
  { id: "streak5", icon: "⚡", fr: ["En feu", "5 bonnes réponses d’affilée"], en: ["On fire", "5 correct answers in a row"] },
  { id: "streak10", icon: "🧠", fr: ["Sans faute", "10 bonnes réponses d’affilée"], en: ["Flawless", "10 correct answers in a row"] },
  { id: "puzzle15", icon: "🧩", fr: ["Doigts de fée", "Finir un puzzle en moins de 15 s"], en: ["Nimble fingers", "Solve a puzzle in under 15 s"] },
  { id: "score10k", icon: "🚀", fr: ["Cinq chiffres", "10 000 points dans un tournoi"], en: ["Five figures", "10,000 points in one tournament"] },
  { id: "score20k", icon: "🌟", fr: ["Hors norme", "20 000 points dans un tournoi"], en: ["Off the charts", "20,000 points in one tournament"] },
  { id: "explorer", icon: "🧭", fr: ["Touche-à-tout", "Jouer aux neuf jeux"], en: ["All-rounder", "Play all nine games"] },
  { id: "citizen", icon: "🌍", fr: ["Citoyen averti", "6 000 points à Citoyens d’Afrique"], en: ["Informed citizen", "6,000 points in Citizens of Africa"] },
  { id: "hard", icon: "🌶️", fr: ["Même pas peur", "Finir un tournoi en difficile"], en: ["Fearless", "Finish a tournament on hard"] },
] as const;
export type BadgeId = typeof BADGES[number]["id"];
