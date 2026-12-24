import { z } from "zod";
import type { Question } from "./game-types";

export const quizCategories = ["Géographie", "Histoire", "Sciences", "Nature", "Arts et littérature", "Musique et cinéma", "Sport", "Vie quotidienne", "Inventions", "Langues et traditions"] as const;
export const quizRegions = ["Afrique", "Amériques", "Asie", "Europe", "Océanie", "Monde"] as const;
export const QUIZ_QUALITY_VERSION = 3;
const numbers: Record<string, string> = {
  zero: "0", deux: "2", trois: "3", quatre: "4", cinq: "5", six: "6", sept: "7", huit: "8",
  neuf: "9", dix: "10", onze: "11", douze: "12", treize: "13", quatorze: "14", quinze: "15",
  seize: "16", vingt: "20", cent: "100",
};
const fillers = new Set(["le", "la", "les", "de", "du", "des", "d", "l", "un", "une", "a", "au", "aux", "en", "et",
  "point", "points", "joueur", "joueurs", "metre", "metres", "seconde", "secondes", "sec", "s", "m", "cm", "an", "ans",
  "but", "buts", "titre", "titres", "medaille", "medailles", "victoire", "victoires", "minute", "minutes", "min",
  "the", "an", "of", "and", "in", "on", "player", "players", "year", "years", "hour", "hours",
  "heure", "heures", "h", "kilometre", "kilometres", "km", "set", "sets", "tour", "tours", "fois"]);
export function normalizeQuizText(text: string) {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(/\s+/).map(word => numbers[word] ?? word).join(" ");
}
export function answerAppearsInQuestion(question: string, answer: string) {
  const q = normalizeQuizText(question), a = normalizeQuizText(answer);
  if (` ${q} `.includes(` ${a} `)) return true;
  const qWords = new Set(q.split(" "));
  const answerWords = a.split(" ").filter(word => word && !fillers.has(word));
  return answerWords.length > 0 && answerWords.every(word => qWords.has(word));
}
export const questionSchema = z.object({
  text: z.string().min(5).max(200),
  options: z.array(z.string().min(1).max(100)).length(4),
  category: z.enum(quizCategories),
  region: z.enum(quizRegions),
  correct: z.number().int().min(0).max(3),
  explanation: z.string().min(1).max(300),
}).superRefine((question, ctx) => {
  if (new Set(question.options.map(option => normalizeQuizText(option).replace(/^(?:le|la|les|l|un|une) /, ""))).size !== 4) {
    ctx.addIssue({ code: "custom", path: ["options"], message: "Les quatre choix doivent être distincts." });
  }
  if (answerAppearsInQuestion(question.text, question.options[question.correct]!)) {
    ctx.addIssue({ code: "custom", path: ["text"], message: "La question contient sa bonne réponse." });
  }
});
export const quizSchema = z.object({ questions: z.array(questionSchema).length(10) }).superRefine(({ questions }, ctx) => {
  if (new Set(questions.map(q => normalizeQuizText(q.text))).size !== questions.length) {
    ctx.addIssue({ code: "custom", path: ["questions"], message: "La série contient des questions répétées." });
  }
});

/** Dix questions au plus 3 par continent (4 pour les sujets mondiaux), ou undefined s'il en manque. */
export function selectBalanced<T extends { text: string; region: string }>(pool: T[]): T[] | undefined {
  const unique = [...new Map(pool.map(q => [normalizeQuizText(q.text), q])).values()];
  const counts = new Map<string, number>(), chosen: T[] = [];
  // One question per region first, then fill within the caps.
  const firsts = quizRegions.flatMap(region => unique.find(q => q.region === region) ?? []);
  for (const q of [...firsts, ...unique.filter(q => !firsts.includes(q))]) {
    const count = counts.get(q.region) ?? 0;
    if (chosen.length === 10 || count >= (q.region === "Monde" ? 4 : 3)) continue;
    counts.set(q.region, count + 1);
    chosen.push(q);
  }
  return chosen.length === 10 ? chosen : undefined;
}

/** Existing rooms are upgraded before the quiz, never while answers are in flight. */
export const isCurrentQuiz = (questions: Question[]) => questions.every(q => q.qualityVersion === QUIZ_QUALITY_VERSION) &&
  quizSchema.safeParse({ questions }).success;

export const quizReviewSchema = z.object({
  decisions: z.array(z.object({
    index: z.number().int().min(0),
    valid: z.boolean(),
    reason: z.string().max(500).optional(),
  })),
});
