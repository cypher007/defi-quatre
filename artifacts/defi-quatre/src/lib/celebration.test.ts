import { test } from "node:test";
import assert from "node:assert/strict";
import { getVirtualGifts } from "./rewards";
import { AudioSynth } from "./audio-synth";
import { ArcadeMusic } from "./music";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RewardGifts } from "../components/reward-gifts";

class Param {
  value = 0;
  setValueAtTime(v: number) { this.value = v; return this; }
  exponentialRampToValueAtTime(v: number) { this.value = v; return this; }
  linearRampToValueAtTime(v: number) { this.value = v; return this; }
  cancelScheduledValues() { return this; }
}
class Node {
  gain = new Param(); frequency = new Param(); pan = new Param(); Q = new Param();
  threshold = new Param(); ratio = new Param();
  type = ""; buffer: unknown; onended: (() => void) | null = null;
  starts: number[] = []; stops: (number | undefined)[] = [];
  connections: Node[] = []; disconnected = false;
  connect(n: Node) { this.connections.push(n); return n; }
  disconnect() { this.disconnected = true; }
  start(t: number) { this.starts.push(t); }
  stop(t?: number) { this.stops.push(t); }
}
class FakeAudio {
  static instances: FakeAudio[] = [];
  currentTime = 0; sampleRate = 44100; state = "suspended"; destination = new Node();
  nodes: Node[] = []; buffers: Node[] = []; oscillators: Node[] = [];
  constructor() { FakeAudio.instances.push(this); }
  node() { const n = new Node(); this.nodes.push(n); return n; }
  createGain() { return this.node(); }
  createDynamicsCompressor() { return this.node(); }
  createBiquadFilter() { return this.node(); }
  createStereoPanner() { return this.node(); }
  createOscillator() { const n = this.node(); this.oscillators.push(n); return n; }
  createBufferSource() { const n = this.node(); this.buffers.push(n); return n; }
  createBuffer(_channels: number, length: number) { return { getChannelData: () => new Float32Array(length) }; }
  async resume() { this.state = "running"; }
  async suspend() { this.state = "suspended"; }
}
const audio = (f: FakeAudio) => f as unknown as AudioContext;

test("Cadeaux: deux premiers dès quatre joueurs, seul gagnant à deux, aucun à un ou trois", () => {
  const players = [100, 400, 200, 300].map((score, i) => ({ id: `${i}`, nickname: `J${i}`, score }));
  assert.deepEqual(getVirtualGifts(players).map(g => g.player.id), ["1", "3"]);
  assert.equal(getVirtualGifts(players)[0].title, "Trophée Champion");
  assert.equal(getVirtualGifts(players)[1].title, "Cristal du podium");
  assert.deepEqual(getVirtualGifts(players.slice(0, 2)).map(g => g.player.id), ["1"]);
  assert.equal(getVirtualGifts(players.slice(0, 1)).length, 0);
  assert.equal(getVirtualGifts(players.slice(0, 3)).length, 0);
  const ten = Array.from({ length: 10 }, (_, i) => ({ id: `${i}`, nickname: `J${i}`, score: i * 10 }));
  assert.deepEqual(getVirtualGifts(ten).map(g => g.player.id), ["9", "8"]);
  assert.deepEqual(players.map(p => p.score), [100, 400, 200, 300]);
  assert.deepEqual(getVirtualGifts(players.map(p => ({ ...p, score: 0 }))).map(g => g.player.id), ["0", "1"]);
});

test("Classement rendu: cadeaux attribués, bouton réservé au bénéficiaire, aucun cadeau au troisième", () => {
  const entries = [400, 300, 200, 100].map((score, i) => ({ id: `p${i}`, nickname: `Joueur ${i + 1}`, score }));
  const html = renderToStaticMarkup(createElement(RewardGifts, { entries, viewerId: "p0", celebrationId: "room:stage:0" }));
  assert.ok(html.includes('data-testid="card-gift-p0"'));
  assert.ok(html.includes('data-testid="card-gift-p1"'));
  assert.ok(!html.includes('data-testid="card-gift-p2"'));
  assert.ok(html.includes('data-testid="button-open-gift-p0"'));
  assert.ok(!html.includes('data-testid="button-open-gift-p1"'));
  assert.ok(html.includes("aucune valeur monétaire"));
  const duo = renderToStaticMarkup(createElement(RewardGifts, { entries: entries.slice(0, 2), viewerId: "p1", celebrationId: "room:final" }));
  assert.ok(duo.includes('data-testid="card-gift-p0"'));
  assert.ok(!duo.includes('data-testid="card-gift-p1"'));
  assert.ok(!duo.includes("button-open-gift"));
  assert.equal(renderToStaticMarkup(createElement(RewardGifts, { entries: entries.slice(0, 3), viewerId: "p0", celebrationId: "room:stage:1" })), "");
});

test("Applaudissements: audience stéréo + jingle, coupure annule les sons déjà programmés", () => {
  const fake = new FakeAudio(), synth = new AudioSynth(audio(fake));
  synth.applause();
  assert.equal(fake.buffers.length, 144);
  assert.equal(fake.oscillators.length, 4);
  assert.ok(fake.buffers.every(n => n.starts.length === 1));
  synth.levels(false, false);
  assert.equal(synth.master.gain.value, 0);
  synth.stop();
  assert.ok([...fake.buffers, ...fake.oscillators].every(n => n.disconnected));
});

test("Musique: un seul ordonnanceur, plusieurs voix et arrêt par canal sans couper les applaudissements", () => {
  const fake = new FakeAudio(); fake.state = "running";
  const synth = new AudioSynth(audio(fake)), music = new ArcadeMusic(synth);
  music.start();
  const count = fake.oscillators.length;
  assert.ok(count >= 6);
  music.start();
  assert.equal(fake.oscillators.length, count);
  synth.applause();
  const applause = fake.buffers.slice(-144);
  music.setScene("quiz");
  assert.ok(fake.oscillators.slice(0, count).every(n => n.disconnected));
  assert.ok(applause.every(n => !n.disconnected));
  music.stop();
  synth.stop();
});

test("Activation par geste, réglages séparés, célébration unique, pause de l'onglet", async () => {
  const events = new Map<string, () => void>(), settings = new Map<string, string>();
  const doc = { hidden: false, addEventListener: (k: string, fn: () => void) => events.set(k, fn), removeEventListener: (k: string) => events.delete(k) };
  Object.assign(globalThis, {
    localStorage: { getItem: (key: string) => settings.get(key) ?? null, setItem: (key: string, v: string) => settings.set(key, v) },
    document: doc,
    window: { AudioContext: FakeAudio, addEventListener: doc.addEventListener, removeEventListener: doc.removeEventListener },
  });
  const sound = await import("./sound");
  const before = FakeAudio.instances.length;
  const cleanup = sound.mountGameAudio();
  assert.equal(sound.isSoundOn(), true);
  assert.equal(sound.isMusicOn(), true);
  assert.equal(sound.getAudioStatus(), "locked");
  assert.equal(FakeAudio.instances.length, before);
  events.get("pointerdown")!();
  await sound.unlockAudio();
  assert.equal(FakeAudio.instances.length, before + 1);
  const fake = FakeAudio.instances.at(-1)!;
  assert.equal(sound.getAudioStatus(), "ready");
  sound.setMusicStyle("electro");
  assert.equal(sound.getMusicStyle(), "electro");
  assert.equal(settings.get("defi4.musicStyle"), "electro");
  sound.setMusicStyle("chill");
  assert.equal(sound.getMusicStyle(), "chill");
  const beforeClaps = fake.buffers.length;
  sound.setAudioScene("results");
  sound.celebrate("room:stage:0");
  assert.equal(fake.buffers.length - beforeClaps, 144);
  sound.celebrate("room:stage:0");
  assert.equal(fake.buffers.length - beforeClaps, 144);
  sound.setMusic(false);
  assert.equal(settings.get("defi4.music"), "off");
  assert.equal(sound.isSoundOn(), true);
  sound.setSound(false);
  const noClaps = fake.buffers.length;
  sound.celebrate("room:stage:1");
  assert.equal(fake.buffers.length, noClaps);
  assert.equal(settings.get("defi4.sound"), "off");
  sound.setSound(true);
  await sound.unlockAudio();
  doc.hidden = true;
  events.get("visibilitychange")!();
  assert.equal(fake.state, "suspended");
  doc.hidden = false;
  events.get("visibilitychange")!();
  await sound.unlockAudio();
  assert.equal(fake.state, "running");
  cleanup();
  assert.equal(events.size, 0);
});
