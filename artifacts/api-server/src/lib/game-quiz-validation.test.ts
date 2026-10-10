import test from "node:test";
import assert from "node:assert/strict";
import { answerAppearsInQuestion, isSportsQuiz, quizSchema, quizReviewSchema, QUIZ_QUALITY_VERSION } from "./game-quiz-validation";

const questions = Array.from({ length: 10 }, (_, i) => ({
  text: `Quelle sélection a remporté le tournoi international de ${2000 + i} ?`,
  options: ["Sénégal", "Zambie", "Cameroun", "Égypte"], correct: 0, category: "Football", explanation: "Une explication factuelle.",
  qualityVersion: QUIZ_QUALITY_VERSION,
}));
test("Réponses révélées: noms, accents, articles, nombres écrits et unités", () => {
  assert.equal(answerAppearsInQuestion("Quel exploit a réalisé Usain Bolt à Berlin ?", "Usain Bolt"), true);
  assert.equal(answerAppearsInQuestion("Le Sénégal a remporté quel match ?", "Sénégal"), true);
  assert.equal(answerAppearsInQuestion("Le trophee Jules-Rimet est attribué à qui ?", "Trophée Jules Rimet"), true);
  assert.equal(answerAppearsInQuestion("Derrière la ligne à trois points, combien vaut un panier ?", "3 points"), true);
  assert.equal(answerAppearsInQuestion("Qui a réalisé 9,58 secondes à Berlin ?", "9.58 s"), true);
  assert.equal(answerAppearsInQuestion("Après ses cinq réalisations, quel est le total du buteur ?", "5 buts"), true);
  assert.equal(answerAppearsInQuestion("Qui a gagné la CAN 2021 ?", "Sénégal"), false);
  assert.equal(answerAppearsInQuestion("Quel athlète a établi le record du 100 m en 2009 ?", "Usain Bolt"), false);
  assert.equal(answerAppearsInQuestion("Qui a marqué lors de la finale de 2018 ?", "Kylian Mbappé"), false);
});
test("Validation: dix questions, choix distincts, énoncés distincts et réponse non révélée", () => {
  assert.equal(quizSchema.safeParse({ questions }).success, true);
  assert.equal(isSportsQuiz(questions), true);
  assert.equal(isSportsQuiz(questions.map(({ qualityVersion: _version, ...q }) => q)), false);
  assert.equal(quizSchema.safeParse({ questions: questions.slice(0, 9) }).success, false);
  const leaked = structuredClone(questions);
  leaked[0]!.text = "Quel trophée le Sénégal a-t-il remporté ?";
  assert.equal(isSportsQuiz(leaked), false);
  const duplicate = structuredClone(questions);
  duplicate[0]!.options[1] = "Senegal";
  assert.equal(isSportsQuiz(duplicate), false);
  duplicate[0]!.options[1] = "Le Sénégal";
  assert.equal(isSportsQuiz(duplicate), false);
  const repeated = structuredClone(questions);
  repeated[1]!.text = repeated[0]!.text;
  assert.equal(isSportsQuiz(repeated), false);
});
test("Audit sémantique: dix décisions distinctes obligatoires, refus conservés", () => {
  const decisions = Array.from({ length: 10 }, (_, index) => ({ index, valid: true, reason: "Fait historique confirmé." }));
  assert.equal(quizReviewSchema.safeParse({ decisions }).success, true);
  assert.equal(quizReviewSchema.safeParse({ decisions: decisions.slice(0, 9) }).success, false);
  assert.equal(quizReviewSchema.safeParse({ decisions: [...decisions.slice(0, 9), decisions[0]] }).success, false);
  decisions[2] = { index: 2, valid: false, reason: "Deux joueurs ex aequo rendent plusieurs choix corrects." };
  assert.equal(quizReviewSchema.parse({ decisions }).decisions[2]!.valid, false);
});
test("Questions élémentaires des anciennes parties refusées", () => {
  const generic = structuredClone(questions);
  generic[0]!.text = "Au football, combien de joueurs chaque équipe aligne-t-elle sur le terrain au coup d’envoi ?";
  generic[0]!.options = ["9", "10", "11", "12"]; generic[0]!.correct = 2;
  assert.equal(isSportsQuiz(generic), false);
  generic[0]!.text = "En cyclisme, quel équipement est indispensable pour protéger la tête ?";
  generic[0]!.options = ["Casque", "Gants", "Lunettes", "Chaussures"]; generic[0]!.correct = 0;
  assert.equal(isSportsQuiz(generic), false);
});
