/** Shared deterministic rules: the browser displays what the server scores. */
export const MAX_PLAYERS = 10;
export const FRUIT_INTERVAL = 550;
export const FRUIT_LIFE = 1800;
export const FRUIT_TYPES = [
  { kind: "banana", name: "Banane", points: 100, radius: 1.05 },
  { kind: "apple", name: "Pomme", points: 50, radius: 1 },
  { kind: "grapes", name: "Raisins", points: 150, radius: .72 },
  { kind: "watermelon", name: "Pastèque", points: 20, radius: 1.4 },
  { kind: "orange", name: "Orange", points: 80, radius: .9 },
  { kind: "strawberry", name: "Fraise", points: 120, radius: .8 },
  { kind: "chili", name: "Piment", points: -100, radius: .78 },
] as const;
export type FruitKind = typeof FRUIT_TYPES[number]["kind"];
export function fruitFor(index: number, seed: number) {
  return FRUIT_TYPES[((index + seed) % FRUIT_TYPES.length + FRUIT_TYPES.length) % FRUIT_TYPES.length]!;
}
export const PUZZLE_SIDE = 3;
export const PUZZLE_DURATION_MS = 45000;
export const PUZZLE_MAX_SCORE = 2000;
export const PUZZLE_MIN_SCORE = 200;
export function puzzleScore(elapsedMs: number) {
  return Math.max(PUZZLE_MIN_SCORE, Math.round(PUZZLE_MAX_SCORE -
    Math.max(0, elapsedMs) / PUZZLE_DURATION_MS * (PUZZLE_MAX_SCORE - PUZZLE_MIN_SCORE)));
}
