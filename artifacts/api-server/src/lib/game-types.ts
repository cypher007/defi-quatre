export interface Question {
  text: string;
  options: string[];
  category: string;
  correct: number;
  explanation: string;
  qualityVersion?: number;
}
export interface Player {
  id: string;
  nickname: string;
  tokenHash: string;
  ready: boolean;
  lastSeen: number;
  scores: number[];
  darts: { x: number; y: number; score: number }[];
  answers: number[];
  slices: number[];
  position: number[];
  escaped: boolean;
  key: boolean;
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
  maze: string[];
  seed: number;
}
export class GameError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
