import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import type { Room, Player } from "./game-types";
import { GameError } from "./game-types";
import { buildContent, contentIds, preloadImages } from "./game-content";
import {
  DEFAULT_SETTINGS, FRUIT_COUNT, FRUIT_GRACE, fruitFor, fruitLaunch, fruitLife, fruitTime, isTimed, memoryDuration, memoryScore,
  puzzleDuration, puzzleScore, questionCount, slotMs, speedScore, stageDuration, validGames, type GameId, type Settings,
} from "@workspace/game-rules";

export const hash = (token: string) => createHash("sha256").update(token).digest("hex");
export const makeToken = () => randomBytes(32).toString("hex");
export const makeCode = () => Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)]).join("");
const RECENT_MAX = 150;
export const gameOf = (room: Room): GameId => room.settings.games[room.stage] ?? "fruits";

export function makePlayer(nickname: string, token: string, now: number, userId?: number): Player {
  return { id: randomUUID(), nickname: nickname.trim(), tokenHash: hash(token), userId, ready: false, lastSeen: now, scores: [0, 0, 0, 0],
    picks: [], slices: [], frozen: [], tiles: [], found: [], misses: 0, solved: false, run: 0, lastRight: "", bestRun: 0 };
}
/** Keeps only known, valid choices; anything else falls back to what the room already had. */
export function mergeSettings(base: Settings, input: Partial<Record<keyof Settings, unknown>> | undefined): Settings {
  const pick = <T,>(value: unknown, allowed: readonly T[], fallback: T) => (allowed.includes(value as T) ? value as T : fallback);
  const games = input?.games as string[] | undefined;
  if (games && !validGames(games)) throw new GameError("Choisissez quatre jeux différents.", 400, "Pick four different games.");
  return {
    games: (games as GameId[] | undefined) ?? base.games,
    difficulty: pick(input?.difficulty, ["easy", "normal", "hard"], base.difficulty), relaxed: pick(input?.relaxed, [true, false], base.relaxed),
    edition: pick(input?.edition, ["world", "africa"], base.edition), lang: pick(input?.lang, ["fr", "en"], base.lang),
  };
}
export function makeRoom(nickname: string, solo: boolean, token: string, options: { settings?: Partial<Settings>; recent?: string[]; userId?: number } = {}): Room {
  const player = makePlayer(nickname, token, Date.now(), options.userId), recent = (options.recent ?? []).slice(-RECENT_MAX);
  const settings = mergeSettings(DEFAULT_SETTINGS, options.settings);
  return { code: makeCode(), solo, hostId: player.id, phase: "lobby", stage: 0, settings, players: [player], startsAt: 0, endsAt: 0,
    seed: randomInt(100000), recent, ...buildContent(settings, recent) };
}
function resetTournament(room: Room) {
  for (const p of room.players) Object.assign(p, { scores: [0, 0, 0, 0], ready: false, run: 0, lastRight: "", bestRun: 0, puzzleMs: undefined });
  Object.assign(room, { stage: 0, phase: "lobby", startsAt: 0, endsAt: 0, seed: randomInt(100000) }, buildContent(room.settings, room.recent));
}
export function tick(room: Room, now: number) {
  // A room opened before games could be chosen starts again from the lobby.
  if (!room.settings) {
    Object.assign(room, { settings: { ...DEFAULT_SETTINGS }, recent: [] });
    room.players = room.players.map((p) => ({ ...makePlayer(p.nickname, "", now), id: p.id, tokenHash: p.tokenHash, lastSeen: p.lastSeen }));
    resetTournament(room);
  }
  if (room.phase === "countdown" && now >= room.startsAt) room.phase = "playing";
  if (room.phase === "playing" && (now >= room.endsAt || (["puzzle", "memory"].includes(gameOf(room)) && room.players.every((p) => p.solved)))) room.phase = "results";
  const host = room.players.find((p) => p.id === room.hostId);
  if (host && now - host.lastSeen > 30000) {
    const active = room.players.find((p) => now - p.lastSeen < 15000);
    if (active) room.hostId = active.id;
  }
}
/** `viewerId` hides what the others picked until the answer is revealed: only the fact that they answered shows. */
export function view(room: Room, now: number, viewerId?: string) {
  const game = gameOf(room), started = room.phase !== "lobby", timed = started && isTimed(game);
  const elapsed = now - room.startsAt, slot = slotMs(game, room.settings), count = questionCount(game);
  const questionIndex = timed ? Math.max(0, Math.min(count - 1, Math.floor(elapsed / slot))) : 0;
  const revealed = (i: number) => room.phase === "results" || room.phase === "finished" || (room.phase === "playing" && elapsed >= (i + 1) * slot);
  const { code, solo, hostId, phase, stage, settings, startsAt, endsAt, quizSource, seed, puzzle } = room;
  return {
    code, solo, hostId, phase, stage, settings, startsAt, endsAt, quizSource, seed, serverTime: now, questionIndex,
    puzzle: { image: puzzle.image, name: puzzle.name, category: puzzle.category },
    cards: started && game === "memory" ? room.cards : [], preload: preloadImages(room),
    seen: room.phase === "finished" ? contentIds(room) : [],
    players: room.players.map((p) => {
      const mine = !viewerId || p.id === viewerId;
      return {
        id: p.id, nickname: p.nickname, ready: p.ready, scores: p.scores, solved: p.solved, misses: p.misses,
        connected: now - p.lastSeen < 15000, total: p.scores.reduce((a, b) => a + b, 0),
        picks: timed && !mine ? p.picks.map((pick, i) => (pick < 0 || revealed(i) ? pick : 0)) : p.picks,
        tiles: mine ? p.tiles : [], found: mine ? p.found : [], slices: mine ? p.slices : [], frozen: mine ? p.frozen : [],
      };
    }),
    questions: (timed ? room.sets[game] ?? [] : []).map((q, i) => ({
      text: q.text, image: q.image, letters: q.letters, options: q.options, category: q.category,
      ...(revealed(i) ? { correct: q.correct, name: q.name, explanation: q.explanation } : {}),
    })),
  };
}
export function begin(room: Room, now: number) {
  const game = gameOf(room);
  for (const p of room.players) Object.assign(p, {
    picks: Array(questionCount(game)).fill(-1), slices: [], frozen: [], found: [], misses: 0, solved: false, tiles: game === "puzzle" ? [...room.puzzle.start] : [],
  });
  room.phase = "countdown"; room.startsAt = now + 3000; room.endsAt = room.startsAt + stageDuration(game, room.settings);
}
export interface Action {
  action: string; ready?: boolean; target?: number; answer?: number; question?: number; from?: number; to?: number; text?: string;
  settings?: Partial<Record<keyof Settings, unknown>>;
}
const late = () => new GameError("Le temps est écoulé pour cette question.", 409, "Time is up for this question.");
const whole = (n: number | undefined, size: number): n is number => n !== undefined && Number.isInteger(n) && n >= 0 && n < size;

export function applyAction(room: Room, p: Player, input: Action, now: number) {
  const { action } = input, isHost = p.id === room.hostId;
  if (action === "leave") {
    room.players = room.players.filter((player) => player.id !== p.id);
    if (isHost) room.hostId = room.players[0]?.id ?? "";
    return;
  }
  if (action === "ready") {
    if (room.phase !== "lobby") throw new GameError("La partie a déjà commencé.", 400, "The game has already started.");
    p.ready = input.ready ?? !p.ready; return;
  }
  if (["start", "next", "replay", "configure"].includes(action)) {
    if (!isHost) throw new GameError("Seul l’hôte peut lancer cette action.", 403, "Only the host can do that.");
    if (action === "configure") {
      if (room.phase !== "lobby") throw new GameError("La partie a déjà commencé.", 400, "The game has already started.");
      room.settings = mergeSettings(room.settings, input.settings);
      Object.assign(room, buildContent(room.settings, room.recent));
    } else if (action === "start") {
      if (room.phase !== "lobby") throw new GameError("La partie a déjà commencé.", 400, "The game has already started.");
      if (room.players.some((player) => !player.ready || now - player.lastSeen > 15000)) throw new GameError("Tous les joueurs doivent être connectés et prêts.", 400, "Every player must be connected and ready.");
      begin(room, now);
    } else if (action === "next") {
      if (room.phase !== "results") throw new GameError("Attendez la fin de l’épreuve.", 400, "Wait for the round to end.");
      if (room.stage === 3) {
        room.phase = "finished";
        const ids = contentIds(room);
        room.recent = [...room.recent.filter((id) => !ids.includes(id)), ...ids].slice(-RECENT_MAX);
        return;
      }
      room.stage++; begin(room, now);
    } else {
      if (room.phase !== "finished") throw new GameError("Terminez le tournoi avant de rejouer.", 400, "Finish the tournament before playing again.");
      resetTournament(room);
    }
    return;
  }
  if (room.phase !== "playing" || now < room.startsAt || now >= room.endsAt) throw new GameError("Cette épreuve n’est pas en cours.", 409, "This round is not in progress.");
  const elapsed = now - room.startsAt, game = gameOf(room), { settings, stage } = room;
  const add = (points: number) => { p.scores[stage] = (p.scores[stage] ?? 0) + points; };

  if (action === "slice" && game === "fruits") {
    const i = input.target;
    // An ice fruit slows this player's fruits: judge the cut on the same clock as the screen.
    const age = whole(i, FRUIT_COUNT) ? fruitTime(elapsed, p.frozen) - fruitLaunch(i, settings) : NaN;
    if (!whole(i, FRUIT_COUNT) || !(age >= (p.frozen.length ? -FRUIT_GRACE : 0) && age <= fruitLife(settings) + FRUIT_GRACE)) throw new GameError("Ce fruit n’est plus à portée.", 409, "This fruit is out of reach.");
    if (p.slices.includes(i)) return;
    const fruit = fruitFor(i, room.seed);
    p.slices.push(i); add(fruit.points);
    if (fruit.kind === "ice") p.frozen.push(elapsed);
  } else if ((action === "pick" || action === "spell") && isTimed(game)) {
    const slot = slotMs(game, settings), i = Math.floor(elapsed / slot), q = room.sets[game]?.[i];
    if (!q || input.question !== i) throw late();
    if (p.picks[i] !== -1) return;
    if (action === "spell") {
      // Wrong tries are free: only the time they take counts.
      if (game !== "words" || input.text?.toUpperCase() !== q.answer) return;
      p.picks[i] = 1;
    } else {
      if (game === "words" || !whole(input.answer, q.options.length)) throw new GameError("Réponse invalide.", 400, "Invalid answer.");
      p.picks[i] = input.answer;
    }
    if (p.picks[i] !== q.correct) { p.run = 0; return; }
    add(speedScore(elapsed, slot));
    // A question left blank breaks the run too.
    p.run = i > 0 && p.lastRight === `${stage}:${i - 1}` ? p.run + 1 : 1;
    p.lastRight = `${stage}:${i}`;
    p.bestRun = Math.max(p.bestRun, p.run);
  } else if (action === "swap" && game === "puzzle") {
    if (p.solved) return;
    const { from, to } = input, size = p.tiles.length;
    if (!whole(from, size) || !whole(to, size) || from === to) throw new GameError("Choisissez deux pièces différentes.", 400, "Pick two different pieces.");
    [p.tiles[from], p.tiles[to]] = [p.tiles[to]!, p.tiles[from]!];
    if (p.tiles.every((piece, at) => piece === at)) { p.solved = true; p.puzzleMs = elapsed; p.scores[stage] = puzzleScore(elapsed, puzzleDuration(settings)); }
  } else if (action === "pair" && game === "memory") {
    if (p.solved) return;
    const { from, to } = input, size = room.cards.length;
    if (!whole(from, size) || !whole(to, size) || from === to || p.found.includes(from) || p.found.includes(to)) throw new GameError("Choisissez deux cartes différentes.", 400, "Pick two different cards.");
    if (room.cards[from] === room.cards[to]) p.found.push(from, to); else p.misses++;
    p.solved = p.found.length === size;
    p.scores[stage] = memoryScore(p.found.length / 2, p.misses, p.solved ? elapsed : null, memoryDuration(settings));
  } else throw new GameError("Action indisponible dans cette épreuve.", 400, "This action is not available in this round.");
}
