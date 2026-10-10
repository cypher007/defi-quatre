import { z } from "zod";
import type { Question } from "./game-types";

export const sportsCategories = ["Football", "Basketball", "Tennis", "Athlétisme", "Natation", "Cyclisme", "Rugby", "Handball", "Volleyball", "Sports de combat", "Jeux olympiques", "Autres sports"] as const;
export const QUIZ_QUALITY_VERSION = 2;
const numbers: Record<string, string> = {
  zero: "0", deux: "2", trois: "3", quatre: "4", cinq: "5", six: "6", sept: "7", huit: "8",
  neuf: "9", dix: "10", onze: "11", douze: "12", treize: "13", quatorze: "14", quinze: "15",
  seize: "16", vingt: "20", cent: "100",
};
const fillers = new Set(["le", "la", "les", "de", "du", "des", "d", "l", "un", "une", "a", "au", "aux", "en", "et",
  "point", "points", "joueur", "joueurs", "metre", "metres", "seconde", "secondes", "sec", "s", "m", "cm", "an", "ans",
  "but", "buts", "titre", "titres", "medaille", "medailles", "victoire", "victoires", "minute", "minutes", "min",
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
const elementary = /(?:combien de joueurs.*(?:terrain|coup d envoi)|quel (?:equipement|accessoire).*(?:proteger|mains)|quel style.*(?:nage|dos)|quel coup.*(?:en jeu|generalement))/;

const questionSchema = z.object({
  text: z.string().min(5).max(250),
  options: z.array(z.string().min(1).max(100)).length(4),
  category: z.enum(sportsCategories),
  correct: z.number().int().min(0).max(3),
  explanation: z.string().min(1).max(300),
}).superRefine((question, ctx) => {
  if (new Set(question.options.map(option => normalizeQuizText(option).replace(/^(?:le|la|les|l|un|une) /, ""))).size !== 4) {
    ctx.addIssue({ code: "custom", path: ["options"], message: "Les quatre choix doivent être distincts." });
  }
  if (answerAppearsInQuestion(question.text, question.options[question.correct]!)) {
    ctx.addIssue({ code: "custom", path: ["text"], message: "La question contient sa bonne réponse : reformule sans la dévoiler." });
  }
  if (elementary.test(normalizeQuizText(question.text))) {
    ctx.addIssue({ code: "custom", path: ["text"], message: "Question trop générique : choisis un fait sportif précis." });
  }
});
export const quizSchema = z.object({ questions: z.array(questionSchema).length(10) }).superRefine(({ questions }, ctx) => {
  if (new Set(questions.map(q => normalizeQuizText(q.text))).size !== questions.length) {
    ctx.addIssue({ code: "custom", path: ["questions"], message: "La série contient des questions répétées." });
  }
});

/** Existing rooms are upgraded before the quiz, never while answers are in flight. */
export const isSportsQuiz = (questions: Question[]) => questions.every(q => q.qualityVersion === QUIZ_QUALITY_VERSION) &&
  quizSchema.safeParse({ questions }).success;

export const quizReviewSchema = z.object({
  decisions: z.array(z.object({
    index: z.number().int().min(0).max(9),
    valid: z.boolean(),
    reason: z.string().min(1).max(500),
  })).length(10),
}).refine(({ decisions }) => new Set(decisions.map(d => d.index)).size === 10,
  "L’audit doit examiner chacune des dix questions exactement une fois.");
