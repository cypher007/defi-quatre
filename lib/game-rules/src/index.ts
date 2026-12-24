/** Shared deterministic rules: the browser displays what the server scores. */
export const MAX_PLAYERS = 10;
/** Longest flight of a fruit, from below the screen and back. */
export const FRUIT_LIFE = 1800;
/** A cut is played on screen before it reaches the server: tolerate a slow network. */
export const FRUIT_GRACE = 400;
/**
 * Launch times (ms). Fruits come in waves that grow and tighten during the 35 s round.
 * Same total as a steady stream (64), so the scoring scale is unchanged; the last
 * fruit lands before the round ends.
 */
const WAVES = [1, 1, 2, 1, 2, 3, 1, 2, 3, 2, 3, 1, 4, 2, 3, 4, 1, 3, 4, 2, 5, 3, 5, 6];
export const FRUIT_LAUNCHES: readonly number[] = WAVES.flatMap((size, wave) => {
  const progress = wave / (WAVES.length - 1);
  const start = 250 + 32000 * (progress + 0.12 * progress * (1 - progress));
  return Array.from({ length: size }, (_, k) => Math.round(start + k * (150 - 40 * progress)));
});
export const FRUIT_COUNT = FRUIT_LAUNCHES.length;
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
/** Deterministic pseudo-random number in [0, 1), identical on every device. */
export function fruitNoise(index: number, seed: number, salt = 0) {
  let h = Math.imul(index + 1, 374761393) ^ Math.imul(seed + 7, 668265263) ^ Math.imul(salt + 13, 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Every run of seven holds each type once, in an order that cannot be memorised. */
export function fruitFor(index: number, seed: number) {
  const size = FRUIT_TYPES.length, bag = Math.floor(index / size);
  const order = FRUIT_TYPES.map((_, i) => i);
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(fruitNoise(bag * size + i, seed, 1) * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return FRUIT_TYPES[order[index % size]!]!;
}
export const PUZZLE_SIDE = 3;
export const PUZZLE_DURATION_MS = 45000;
export const PUZZLE_MAX_SCORE = 2000;
export const PUZZLE_MIN_SCORE = 200;
export function puzzleScore(elapsedMs: number) {
  return Math.max(PUZZLE_MIN_SCORE, Math.round(PUZZLE_MAX_SCORE -
    Math.max(0, elapsedMs) / PUZZLE_DURATION_MS * (PUZZLE_MAX_SCORE - PUZZLE_MIN_SCORE)));
}
