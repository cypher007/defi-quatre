import { randomInt } from "node:crypto";
import type { Lang, Settings } from "@workspace/game-rules";
import type { Question } from "./game-types";
import { CITIZEN_BANK } from "./bank-citizen";
import { GENERAL_BANK } from "./bank-general";
import { selectBalanced } from "./game-quiz-validation";

/**
 * [id, region, category, level 1-3, question fr, question en, options fr, options en, explanation fr, explanation en].
 * Options are separated by "|", the right one first; empty English options are the same as in French.
 */
export type BankRow = [string, string, string, 1 | 2 | 3, string, string, string, string, string, string];

export function shuffle<T>(items: readonly T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}
/** Random order, with anything served recently pushed to the end, the oldest first. */
export function freshFirst<T>(items: readonly T[], idOf: (item: T) => string, recent: readonly string[]) {
  return shuffle(items).map((item) => ({ item, seen: recent.lastIndexOf(idOf(item)) })).sort((a, b) => a.seen - b.seen).map((x) => x.item);
}
export function fromRow([id, region, category, , fr, en, optionsFr, optionsEn, whyFr, whyEn]: BankRow, lang: Lang): Question & { text: string; region: string } {
  const all = (lang === "en" && optionsEn ? optionsEn : optionsFr).split("|"), options = shuffle(all);
  return { id: `k:${id}`, region, category, text: lang === "en" ? en : fr, options, correct: options.indexOf(all[0]!), explanation: lang === "en" ? whyEn : whyFr };
}
function byLevel(bank: readonly BankRow[], s: Settings) {
  const wanted = s.difficulty === "easy" ? [1, 2] : s.difficulty === "hard" ? [2, 3] : [1, 2, 3];
  const rows = bank.filter((row) => wanted.includes(row[3]));
  return rows.length >= 20 ? rows : bank;
}
const idOf = (row: BankRow) => `k:${row[0]}`;
/** Ten ready questions of general knowledge, balanced across continents or all about Africa. */
export function bankQuiz(s: Settings, recent: readonly string[]): Question[] {
  if (s.edition === "africa") return freshFirst(GENERAL_BANK.filter((r) => r[1] === "Afrique"), idOf, recent).slice(0, 10).map((r) => fromRow(r, s.lang));
  const pool = freshFirst(byLevel(GENERAL_BANK, s), idOf, recent).map((r) => fromRow(r, s.lang));
  return shuffle(selectBalanced(pool) ?? pool.slice(0, 10));
}
export const citizenQuiz = (s: Settings, recent: readonly string[]) =>
  shuffle(freshFirst(byLevel(CITIZEN_BANK, s), idOf, recent).slice(0, 10)).map((r) => fromRow(r, s.lang));
