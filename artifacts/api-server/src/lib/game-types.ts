import type { Settings } from "@workspace/game-rules";

/** One timed question of any game: quiz, dishes, flags, sums or words. */
export interface Question {
  id?: string;
  text?: string;
  image?: string;
  /** Scrambled letters of a word to find; `answer` is the word. */
  letters?: string;
  answer?: string;
  options: string[];
  category?: string;
  correct: number;
  /** Shown with the answer: dish or country name. */
  name?: string;
  explanation?: string;
  region?: string;
  qualityVersion?: number;
}
export type QuizQuestion = Question & { text: string; category: string; explanation: string };
export interface Puzzle {
  id: string;
  image: string;
  name: string;
  category: string;
  start: number[];
}
export interface Player {
  id: string;
  nickname: string;
  tokenHash: string;
  /** Account to credit at the end of the tournament; never sent to browsers. */
  userId?: number;
  ready: boolean;
  lastSeen: number;
  scores: number[];
  /** Answers to the current game's questions, -1 while unanswered. */
  picks: number[];
  slices: number[];
  /** Elapsed times of the ice fruits cut, see fruitTime(). */
  frozen: number[];
  tiles: number[];
  /** Memory cards already paired. */
  found: number[];
  misses: number;
  solved: boolean;
  /** Current and best run of correct answers, and fastest puzzle, for records. */
  run: number;
  lastRight: string;
  bestRun: number;
  puzzleMs?: number;
}
export interface Room {
  code: string;
  solo: boolean;
  hostId: string;
  phase: "lobby" | "countdown" | "playing" | "results" | "finished";
  stage: number;
  settings: Settings;
  players: Player[];
  startsAt: number;
  endsAt: number;
  /** Questions of the timed games chosen for this room, by game. */
  sets: Partial<Record<string, Question[]>>;
  quizSource: "ai" | "bank";
  puzzle: Puzzle;
  /** Photo of each memory card, in board order. */
  cards: string[];
  seed: number;
  /** Contents served lately, so that rematches bring new ones. */
  recent: string[];
}
export class GameError extends Error {
  constructor(message: string, public status = 400, public en = message) { super(message); }
}
