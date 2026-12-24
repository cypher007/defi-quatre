import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { BADGES } from "@workspace/game-rules";
import { CITIZEN_BANK } from "./bank-citizen";
import { GENERAL_BANK } from "./bank-general";
import { fromRow } from "./game-bank";
import { FLAGS, countryName, flagImage } from "./game-flags";
import { DISH_BANK } from "./game-dishes";
import { PUZZLE_BANK } from "./game-puzzles";
import { allWords } from "./game-words";
import { earnedBadges } from "./badges";
import { quizCategories, quizRegions } from "./game-quiz-validation";

test("the reserve is complete and well formed in both languages", () => {
  const rows = [...GENERAL_BANK, ...CITIZEN_BANK];
  assert.ok(GENERAL_BANK.length >= 100); assert.ok(CITIZEN_BANK.length >= 40);
  assert.equal(new Set(rows.map((r) => r[0])).size, rows.length);
  for (const row of rows) for (const lang of ["fr", "en"] as const) {
    const q = fromRow(row, lang), right = q.options[q.correct]!;
    assert.equal(q.options.length, 4, row[0]); assert.equal(new Set(q.options).size, 4, row[0]);
    assert.ok(q.options.every((o) => o.trim() === o && o.length > 0 && o.length <= 60), row[0]);
    assert.ok(q.text.length <= 200 && q.text.trim().endsWith("?"), row[0]); assert.ok(q.explanation!.length > 5);
    if (right.length > 3) assert.ok(!q.text.toLowerCase().includes(right.toLowerCase()), `${row[0]} gives its answer away`);
    assert.ok((quizRegions as readonly string[]).includes(row[1]), row[1]);
    if (row[0].startsWith("g")) assert.ok((quizCategories as readonly string[]).includes(row[2]), row[2]);
  }
});
test("countries have a name in both languages", () => {
  const codes = [...Object.values(FLAGS).flatMap((l) => l.split(" ")), ...DISH_BANK.flatMap((d) => [d[2], ...d[3].split(" ")])];
  for (const code of codes) for (const lang of ["fr", "en"] as const) assert.notEqual(countryName(code, lang), code);
  assert.equal(new Set(DISH_BANK.map((d) => d[0])).size, DISH_BANK.length);
  for (const d of DISH_BANK) { assert.equal(d[3].split(" ").length, 2, d[1]); assert.ok(!d[3].split(" ").includes(d[2]), d[1]); }
});
test("no word has another word of the list as an anagram", () => {
  for (const lang of ["fr", "en"] as const) {
    const words = [...new Set(allWords(lang).map((w) => w.word))];
    assert.equal(new Set(words.map((w) => [...w].sort().join(""))).size, words.length);
    assert.ok(words.every((w) => /^[A-Z]{5,9}$/.test(w) || w.length === 4), words.filter((w) => !/^[A-Z]{4,9}$/.test(w)).join());
  }
});
test("badges follow the results", () => {
  const none = { played: 0, wins: 0, bestTotal: 0, bestRun: 0, hard: false, bestByGame: [] };
  assert.deepEqual(earnedBadges(none), []);
  assert.deepEqual(earnedBadges({ ...none, played: 1, bestTotal: 12000, bestRun: 5, fastestPuzzleMs: 14000 }), ["first", "streak5", "puzzle15", "score10k"]);
  assert.equal(new Set(BADGES.map((b) => b.id)).size, BADGES.length);
});
test("every picture of the game exists", () => {
  // Tests run from artifacts/api-server.
  const has = (path: string) => existsSync(`../defi-quatre/public/${path}`);
  for (const [id] of DISH_BANK) assert.ok(has(`plats/${id}.jpg`), id);
  for (const [id] of PUZZLE_BANK) assert.ok(has(`puzzle/${id}.jpg`), id);
  for (const code of Object.values(FLAGS).flatMap((l) => l.split(" "))) assert.ok(has(flagImage(code)), code);
  assert.ok(DISH_BANK.length >= 60 && PUZZLE_BANK.length >= 40);
});
