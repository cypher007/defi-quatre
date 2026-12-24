import test from "node:test";
import assert from "node:assert/strict";
import {
  FRUIT_COUNT, GAME_IDS, fruitFor, fruitLaunch, fruitLife, fruitTime, memoryDuration, puzzleDuration, puzzleScore, questionCount,
  slotMs, speedScore, stageDuration, type GameId, type Settings,
} from "@workspace/game-rules";
import { applyAction, gameOf, makePlayer, makeRoom, mergeSettings, tick, view } from "./game-engine";
import { contentIds } from "./game-content";
import type { Room } from "./game-types";

const PACES: Settings[] = (["easy", "normal", "hard"] as const).flatMap((difficulty) => [false, true].flatMap((relaxed) => (["world", "africa"] as const).map((edition) =>
  ({ games: ["fruits", "quiz", "dishes", "puzzle"], difficulty, relaxed, edition, lang: relaxed ? "en" : "fr" } as Settings))));
/** A two-player room playing `game` first, at t0. */
function playing(game: GameId, extra: Partial<Settings> = {}) {
  const games = [game, ...GAME_IDS.filter((g) => g !== game)].slice(0, 4) as GameId[];
  const room = makeRoom("Awa", false, "a", { settings: { ...extra, games } }), host = room.players[0]!, now = Date.now();
  const guest = makePlayer("Kofi", "b", now); room.players.push(guest);
  host.ready = guest.ready = true;
  applyAction(room, host, { action: "start" }, now);
  tick(room, room.startsAt);
  assert.equal(gameOf(room), game);
  return { room, host, guest, t0: room.startsAt };
}
const refuses = (fn: () => void, status?: number) => assert.throws(fn, (e: { status?: number; en?: string }) => Boolean(e.en) && (status === undefined || e.status === status));

test("every game yields complete, valid content for all settings", () => {
  for (const base of PACES) for (let start = 0; start < GAME_IDS.length; start += 4) {
    const games = [...GAME_IDS, ...GAME_IDS].slice(start, start + 4) as GameId[], room = makeRoom("Awa", true, "t", { settings: { ...base, games } });
    for (const game of games) {
      const set = room.sets[game];
      assert.equal(set?.length ?? 0, questionCount(game), game);
      for (const q of set ?? []) {
        if (game === "words") { assert.notEqual(q.letters, q.answer); assert.equal([...q.letters!].sort().join(), [...q.answer!].sort().join()); assert.ok(q.answer!.length <= 9); continue; }
        assert.equal(new Set(q.options).size, q.options.length, JSON.stringify(q));
        assert.ok(q.options.length >= 3 && q.options.length <= 4 && q.options[q.correct] !== undefined);
      }
      if (game !== "math") assert.equal(new Set(set?.map((q) => q.id)).size, set?.length ?? 0);
    }
    if (games.includes("memory")) for (const card of new Set(room.cards)) assert.equal(room.cards.filter((c) => c === card).length, 2);
    assert.ok(room.puzzle.start.every((piece, at) => piece !== at));
  }
});
test("sums announce the right result", () => {
  for (const difficulty of ["easy", "normal", "hard"] as const) for (let k = 0; k < 40; k++)
    for (const q of makeRoom("Awa", true, "t", { settings: { games: ["math", "quiz", "dishes", "puzzle"], difficulty } }).sets["math"]!) {
      const js = q.text!.replace(" = ?", "").replaceAll("−", "-").replaceAll("×", "*").replaceAll("÷", "/");
      assert.match(js, /^[\d+\-*/ ]+$/);
      assert.equal(Number(q.options[q.correct]), Function(`return ${js}`)());
    }
});
test("only four different known games can be chosen, by the host, in the lobby", () => {
  const room = makeRoom("Awa", false, "a"), host = room.players[0]!, guest = makePlayer("Kofi", "b", Date.now()); room.players.push(guest);
  const games = ["memory", "flags", "words", "math"] as GameId[];
  for (const bad of [["fruits"], ["fruits", "fruits", "quiz", "puzzle"], ["fruits", "quiz", "puzzle", "poker"]]) refuses(() => mergeSettings(room.settings, { games: bad }));
  refuses(() => applyAction(room, guest, { action: "configure", settings: { games } }, Date.now()), 403);
  applyAction(room, host, { action: "configure", settings: { games, difficulty: "hard" } }, Date.now());
  assert.deepEqual(room.settings.games, games); assert.equal(room.settings.difficulty, "hard"); assert.equal(room.cards.length, 20);
  host.ready = guest.ready = true; applyAction(room, host, { action: "start" }, Date.now());
  refuses(() => applyAction(room, host, { action: "configure", settings: {} }, Date.now()));
});
test("timed games: speed score, one answer per question, runs and late answers", () => {
  for (const game of ["quiz", "citizen", "dishes", "flags", "math"] as const) {
    const { room, host, t0 } = playing(game), slot = slotMs(game, room.settings), set = room.sets[game]!;
    const pick = (i: number, right: boolean, at = i * slot + 1000) => applyAction(room, host, { action: "pick", question: i, answer: right ? set[i]!.correct : (set[i]!.correct + 1) % set[i]!.options.length }, t0 + at);
    pick(0, true); assert.equal(host.scores[0], speedScore(1000, slot));
    pick(0, true); assert.equal(host.scores[0], speedScore(1000, slot), "no double scoring");
    pick(1, true); pick(2, false); assert.equal(host.bestRun, 2);
    pick(3, true); pick(5, true); assert.equal(host.run, 1, "a blank answer breaks the run");
    refuses(() => pick(6, true, 7 * slot + 1), 409);
    refuses(() => applyAction(room, host, { action: "pick", question: 7, answer: 9 }, t0 + 7 * slot + 1));
    assert.equal(room.sets[game]!.length * slot, stageDuration(game, room.settings));
  }
});
test("answers stay hidden until the question closes, and rivals' picks are masked", () => {
  const { room, host, guest, t0 } = playing("quiz"), slot = slotMs("quiz", room.settings), right = room.sets["quiz"]![0]!.correct || 1;
  applyAction(room, host, { action: "pick", question: 0, answer: right }, t0 + 500);
  const during = view(room, t0 + 600, guest.id), after = view(room, t0 + slot, guest.id);
  assert.equal(during.questions[0]!.correct, undefined); assert.equal(during.questions[0]!.explanation, undefined);
  assert.equal(during.players[0]!.picks[0], 0); assert.equal(after.players[0]!.picks[0], right);
  assert.equal(after.questions[0]!.correct, room.sets["quiz"]![0]!.correct);
  assert.ok(!JSON.stringify(during).includes("tokenHash") && !JSON.stringify(during).includes("userId"));
  assert.equal(view(room, t0, guest.id).questions.length, 10);
  room.phase = "lobby"; assert.equal(view(room, t0, guest.id).questions.length, 0);
});
test("words: wrong tries are free, the answer never travels before the end", () => {
  const { room, host, t0 } = playing("words"), word = room.sets["words"]![0]!.answer!;
  assert.ok(!JSON.stringify(view(room, t0 + 10, host.id)).includes(`"${word}"`));
  applyAction(room, host, { action: "spell", question: 0, text: "ZZZZ" }, t0 + 100);
  assert.equal(host.scores[0], 0);
  refuses(() => applyAction(room, host, { action: "pick", question: 0, answer: 1 }, t0 + 150));
  applyAction(room, host, { action: "spell", question: 0, text: word.toLowerCase() }, t0 + 200);
  assert.equal(host.scores[0], speedScore(200, slotMs("words", room.settings)));
});
test("fruits: same order everywhere, rare specials, every level ends in time", () => {
  for (const s of PACES) for (let i = 0; i < FRUIT_COUNT; i++) assert.ok(fruitLaunch(i, s) + fruitLife(s) <= stageDuration("fruits", s), `${s.difficulty} ${i}`);
  for (let seed = 0; seed < 300; seed++) {
    const kinds = Array.from({ length: FRUIT_COUNT }, (_, i) => fruitFor(i, seed).kind), ice = kinds.flatMap((k, i) => (k === "ice" ? [i] : []));
    assert.equal(kinds.filter((k) => k === "gold").length, 3); assert.equal(ice.length, 2);
    assert.ok(fruitLaunch(ice[1]!, PACES[0]!) - fruitLaunch(ice[0]!, PACES[0]!) > 8000);
  }
});
test("ice slows only the player who cut it, then lets them catch up", () => {
  const { room, host, guest, t0 } = playing("fruits"), s = room.settings;
  const ice = Array.from({ length: FRUIT_COUNT }, (_, i) => i).find((i) => fruitFor(i, room.seed).kind === "ice")!, at = fruitLaunch(ice, s) + 500;
  applyAction(room, host, { action: "slice", target: ice }, t0 + at);
  assert.deepEqual(host.frozen, [at]); assert.equal(host.scores[0], 50);
  // A fruit launched just after stays longer in the air for this player only.
  const next = Array.from({ length: FRUIT_COUNT }, (_, i) => i).find((i) => fruitLaunch(i, s) > at + 200)!, lateCut = fruitLaunch(next, s) + fruitLife(s) + 1000;
  applyAction(room, host, { action: "slice", target: next }, t0 + lateCut);
  refuses(() => applyAction(room, guest, { action: "slice", target: next }, t0 + lateCut), 409);
  assert.equal(fruitTime(at + 12000, [at]), at + 12000);
  for (let t = 0; t < 34000; t += 50) assert.ok(fruitTime(t + 50, [8000, 21000]) > fruitTime(t, [8000, 21000]), "time never goes back");
  refuses(() => applyAction(room, host, { action: "slice", target: FRUIT_COUNT - 1 }, t0 + 1000), 409);
});
test("puzzle: scored once when solved, everyone done ends the round", () => {
  for (const difficulty of ["normal", "hard"] as const) {
    const { room, host, guest, t0 } = playing("puzzle", { difficulty });
    assert.equal(host.tiles.length, difficulty === "hard" ? 16 : 9);
    for (const p of [host, guest]) for (let i = 0; i < p.tiles.length; i++) if (p.tiles[i] !== i) applyAction(room, p, { action: "swap", from: i, to: p.tiles.indexOf(i) }, t0 + 9000);
    assert.ok(host.solved); assert.equal(host.puzzleMs, 9000); assert.equal(host.scores[0], puzzleScore(9000, puzzleDuration(room.settings)));
    tick(room, t0 + 9001); assert.equal(room.phase, "results");
  }
});
test("memory: pairs, misses and early finish", () => {
  const { room, host, guest, t0 } = playing("memory"), twin = (i: number) => room.cards.findIndex((c, j) => j !== i && c === room.cards[i]);
  const other = room.cards.findIndex((c, j) => j > 0 && c !== room.cards[0]);
  applyAction(room, host, { action: "pair", from: 0, to: other }, t0 + 100); assert.equal(host.misses, 1); assert.equal(host.scores[0], 0);
  applyAction(room, host, { action: "pair", from: 0, to: twin(0) }, t0 + 200); assert.equal(host.scores[0], 85);
  refuses(() => applyAction(room, host, { action: "pair", from: 0, to: twin(0) }, t0 + 300));
  for (const p of [host, guest]) for (let i = 0; i < room.cards.length; i++) if (!p.found.includes(i)) applyAction(room, p, { action: "pair", from: i, to: twin(i) }, t0 + 6000);
  assert.ok(host.solved); assert.equal(host.scores[0], 800 - 15 + Math.round(1200 - 1000 * 6000 / memoryDuration(room.settings)));
  tick(room, t0 + 6001); assert.equal(room.phase, "results");
});
test("a rematch brings contents not seen lately", () => {
  const settings = { games: ["quiz", "flags", "dishes", "citizen"] as GameId[] };
  const room = makeRoom("Awa", true, "a", { settings }), host = room.players[0]!, first = contentIds(room);
  room.phase = "results"; room.stage = 3;
  applyAction(room, host, { action: "next" }, Date.now()); assert.equal(room.phase, "finished");
  applyAction(room, host, { action: "replay" }, Date.now()); assert.equal(room.phase, "lobby");
  const again = contentIds(room).filter((id) => first.includes(id));
  assert.ok(again.every((id) => id.startsWith("d:p2") || id.startsWith("f:")), again.join()); // small Oceania lists may repeat
  assert.ok(contentIds(makeRoom("Awa", true, "a", { settings, recent: first })).filter((id) => first.includes(id) && /^k:/.test(id)).length === 0);
});
test("a room from the previous version goes back to a playable lobby", () => {
  const room = makeRoom("Awa", false, "a"), old = structuredClone(room) as Partial<Room>;
  for (const key of ["settings", "sets", "cards", "recent", "quizSource"] as const) delete old[key];
  old.phase = "playing"; old.stage = 1;
  tick(old as Room, Date.now());
  assert.equal(old.phase, "lobby"); assert.equal(old.players![0]!.tokenHash, room.players[0]!.tokenHash);
  view(old as Room, Date.now());
});
test("host duties move to a connected player, and only a full, ready room starts", () => {
  const room = makeRoom("Awa", false, "a"), now = Date.now(), guest = makePlayer("Kofi", "b", now + 31000); room.players.push(guest);
  room.players[0]!.ready = true;
  refuses(() => applyAction(room, room.players[0]!, { action: "start" }, now));
  tick(room, now + 31000); assert.equal(room.hostId, guest.id);
  applyAction(room, guest, { action: "leave" }, now); assert.equal(room.hostId, room.players[0]!.id);
});
