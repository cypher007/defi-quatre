import test from "node:test";
import assert from "node:assert/strict";
import { answerAppearsInQuestion, isCurrentQuiz, quizSchema, selectBalanced, quizRegions, QUIZ_QUALITY_VERSION } from "./game-quiz-validation";

const questions = Array.from({ length: 10 }, (_, i) => ({
  text: `Question de culture numéro ${i + 100} ?`, region: quizRegions[i % 6]!,
  options: ["Le Nil", "Amazone", "Mékong", "Danube"], correct: 0, category: "Géographie" as const,
  explanation: "Une explication.", qualityVersion: QUIZ_QUALITY_VERSION,
}));
test("Réponses révélées dans l’énoncé détectées", () => {
  assert.equal(answerAppearsInQuestion("Quel fleuve, le Nil, traverse Le Caire ?", "Le Nil"), true);
  assert.equal(answerAppearsInQuestion("Quel fleuve traverse Le Caire ?", "Le Nil"), false);
});
test("Validation: dix questions, choix distincts, anciennes versions remplacées", () => {
  assert.equal(isCurrentQuiz(questions), true);
  assert.equal(isCurrentQuiz(questions.map(q => ({ ...q, qualityVersion: 2 }))), false);
  assert.equal(quizSchema.safeParse({ questions: questions.slice(0, 9) }).success, false);
  const duplicate = structuredClone(questions);
  duplicate[0]!.options[1] = "Nil";
  assert.equal(isCurrentQuiz(duplicate), false);
});
test("Équilibre entre continents: plafonds respectés, sinon nouvelle tentative", () => {
  const pool = Array.from({ length: 30 }, (_, i) => ({ text: `Sujet ${i + 100}`, region: i < 15 ? "Europe" : quizRegions[i % 6]! }));
  const chosen = selectBalanced(pool)!;
  assert.equal(chosen.length, 10);
  for (const region of quizRegions) assert.ok(chosen.filter(q => q.region === region).length <= (region === "Monde" ? 4 : 3));
  assert.equal(new Set(chosen.map(q => q.region)).size, 6);
  assert.equal(selectBalanced(pool.slice(0, 15)), undefined);
});
