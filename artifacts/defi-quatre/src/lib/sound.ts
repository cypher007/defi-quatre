import { AudioSynth } from "./audio-synth";
import { ArcadeMusic, type AudioScene, type MusicStyle } from "./music";

const stored = (key: string) => { try { return localStorage.getItem(key) !== "off"; } catch { return true; } };
let enabled = stored("defi4.sound"), musicEnabled = stored("defi4.music");
const readMusicStyle = (): MusicStyle => {
  try {
    const value = localStorage.getItem("defi4.musicStyle");
    return value === "chill" || value === "electro" ? value : "arcade";
  } catch { return "arcade"; }
};
let musicStyle = readMusicStyle();
let synth: AudioSynth | null = null, music: ArcadeMusic | null = null;
let scene: AudioScene = "lobby";
let status: "locked" | "ready" | "unavailable" = "locked";
const listeners = new Set<(v: boolean) => void>(), musicListeners = new Set<(v: boolean) => void>();
const musicStyleListeners = new Set<(v: MusicStyle) => void>();
const statusListeners = new Set<(v: typeof status) => void>();
const celebrations = new Set<string>();
let pendingCelebration: string | null = null;

export const isSoundOn = () => enabled;
export const isMusicOn = () => musicEnabled;
export const getMusicStyle = () => musicStyle;
export const getAudioStatus = () => status;
const persist = (key: string, value: boolean) => { try { localStorage.setItem(key, value ? "on" : "off"); } catch { /* Private browsing can deny storage. */ } };
const persistMusicStyle = (value: MusicStyle) => { try { localStorage.setItem("defi4.musicStyle", value); } catch { /* Private browsing can deny storage. */ } };
export function onSoundChange(fn: (v: boolean) => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export function onMusicChange(fn: (v: boolean) => void) { musicListeners.add(fn); return () => { musicListeners.delete(fn); }; }
export function onMusicStyleChange(fn: (v: MusicStyle) => void) { musicStyleListeners.add(fn); return () => { musicStyleListeners.delete(fn); }; }
export function onAudioStatusChange(fn: (v: typeof status) => void) { statusListeners.add(fn); return () => { statusListeners.delete(fn); }; }
function notifyStatus(next: typeof status) { status = next; statusListeners.forEach(fn => fn(next)); }
function sync() {
  synth?.levels(enabled, musicEnabled);
  if (enabled && musicEnabled && synth?.context.state === "running" && !document.hidden) music?.start();
  else music?.stop();
}

/** Called synchronously from a user gesture to satisfy browser autoplay rules. */
export async function unlockAudio() {
  if (!enabled || document.hidden || status === "unavailable") return;
  try {
    if (!synth) {
      const Audio = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Audio) { notifyStatus("unavailable"); return; }
      synth = new AudioSynth(new Audio());
      music = new ArcadeMusic(synth);
      music.setScene(scene);
      music.setStyle(musicStyle);
    }
    await synth.context.resume();
    notifyStatus(synth.context.state === "running" ? "ready" : "locked");
    sync();
    if (status === "ready" && pendingCelebration && enabled) {
      synth.applause();
      pendingCelebration = null;
    }
  } catch {
    notifyStatus("locked");
    // Retain gesture listeners so the player can retry when the browser allows it.
  }
}
export function setSound(value: boolean) {
  enabled = value;
  persist("defi4.sound", value);
  if (!value) { pendingCelebration = null; synth?.stop(); }
  sync();
  listeners.forEach(fn => fn(value));
  if (value) void unlockAudio();
}
export function setMusic(value: boolean) {
  musicEnabled = value;
  persist("defi4.music", value);
  sync();
  musicListeners.forEach(fn => fn(value));
  if (value) void unlockAudio();
}
export function setMusicStyle(value: MusicStyle) {
  if (value === musicStyle) return;
  musicStyle = value;
  persistMusicStyle(value);
  music?.setStyle(value);
  musicStyleListeners.forEach(fn => fn(value));
}
export function setAudioScene(value: AudioScene) {
  scene = value;
  music?.setScene(value);
  if (value !== "results" && value !== "final") pendingCelebration = null;
}
export function celebrate(id: string) {
  if (celebrations.has(id)) return;
  celebrations.add(id);
  if (celebrations.size > 128) celebrations.delete(celebrations.values().next().value!);
  if (!enabled) return;
  if (synth?.context.state === "running" && !document.hidden) synth.applause();
  else pendingCelebration = id;
}
export function mountGameAudio() {
  const gesture = () => { void unlockAudio(); };
  const visibility = () => {
    if (document.hidden) {
      music?.stop();
      synth?.stop();
      if (synth) void synth.context.suspend().catch(() => {});
    } else void unlockAudio();
  };
  window.addEventListener("pointerdown", gesture, true);
  window.addEventListener("keydown", gesture, true);
  document.addEventListener("visibilitychange", visibility);
  return () => {
    window.removeEventListener("pointerdown", gesture, true);
    window.removeEventListener("keydown", gesture, true);
    document.removeEventListener("visibilitychange", visibility);
    music?.stop();
    synth?.stop();
  };
}
export function blip(freq = 440, dur = .08, type: OscillatorType = "square", volume = .05) {
  if (!enabled || document.hidden || synth?.context.state !== "running") return;
  synth.tone(freq, synth.context.currentTime, dur, type, volume, synth.effects, freq * 1.6);
}
function play(fn: (s: AudioSynth, t: number) => void) {
  if (!enabled || document.hidden || synth?.context.state !== "running") return;
  fn(synth, synth.context.currentTime);
}
/** Short vibration on phones, silenced with the sound. */
export function buzz(pattern: number | number[]) {
  if (enabled) navigator.vibrate?.(pattern);
}
export const sfx = {
  /** Blade, then the wet crunch of the flesh: bigger fruits sound lower. */
  slice: (size = 1, pan = 0) => {
    buzz(12);
    play((s, t) => {
      s.sweep(t, 5200, 1500, .11, .5, .9, pan);
      s.sweep(t + .025, 1300 / size, 320 / size, .16, .85, 1.4, pan);
      s.tone(210 / size, t + .02, .1, "sine", .2, s.effects, 85 / size);
    });
  },
  swing: (pan = 0) => play((s, t) => s.sweep(t, 700, 2600, .16, .16, 1.2, pan)),
  combo: (count: number) => play((s, t) => [0, 4, 7, 12].slice(0, Math.min(4, count)).forEach((n, i) => s.tone(523 * 2 ** (n / 12), t + i * .06, .16, "triangle", .1))),
  burn: () => {
    buzz([30, 40, 70]);
    play((s, t) => { s.sweep(t, 3200, 500, .38, .5, .7); s.tone(150, t, .32, "sawtooth", .09, s.effects, 60); });
  },
  lift: () => { buzz(6); play((s, t) => s.sweep(t, 900, 1900, .06, .16, 1)); },
  drop: () => { buzz(10); play((s, t) => { s.sweep(t, 1500, 380, .07, .6, .8); s.tone(130, t, .08, "sine", .2, s.effects, 70); }); },
  tick: () => blip(880, .05, "square", .04),
  hurry: () => play((s, t) => s.tone(1250, t, .045, "sine", .09)),
  go: () => blip(520, .25, "triangle", .08),
  good: () => { buzz([12, 40, 12]); blip(523, .1, "triangle"); setTimeout(() => blip(784, .15, "triangle"), 90); },
  bad: () => { buzz(60); blip(160, .2, "sawtooth"); },
  transition: () => { blip(330, .3, "sine", .06); blip(660, .4, "triangle", .04); },
};
