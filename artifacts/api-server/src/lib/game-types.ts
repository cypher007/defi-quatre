export interface Question {
  text: string;
  options: string[];
  category: string;
  correct: number;
  explanation: string;
  region?: string;
  qualityVersion?: number;
}
export interface Dish {
  image: string;
  name: string;
  options: string[];
  correct: number;
}
export interface Puzzle {
  image: string;
  name: string;
  category: string;
  start: number[];
}
export interface Player {
  id: string;
  nickname: string;
  tokenHash: string;
  ready: boolean;
  lastSeen: number;
  scores: number[];
  guesses: number[];
  answers: number[];
  slices: number[];
  tiles: number[];
  solved: boolean;
  lastAction: number;
}
export interface Room {
  code: string;
  solo: boolean;
  hostId: string;
  phase: "lobby" | "countdown" | "playing" | "results" | "finished";
  stage: number;
  players: Player[];
  startsAt: number;
  endsAt: number;
  quiz: Question[];
  quizSource: string;
  /** Set while the quiz is being written in the background (ms timestamp). */
  quizPendingSince?: number;
  dishes: Dish[];
  puzzle: Puzzle;
  seed: number;
}
export class GameError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
