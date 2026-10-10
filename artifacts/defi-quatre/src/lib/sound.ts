import { AudioSynth } from "./audio-synth";
import { ArcadeMusic, type AudioScene } from "./music";

const stored = (key: string) => { try { return localStorage.getItem(key) !== "off"; } catch { return true; } };
let enabled = stored("defi4.sound"), musicEnabled = stored("defi4.music");
let synth: AudioSynth | null = null, music: ArcadeMusic | null = null;
let scene: AudioScene = "lobby";
let status: "locked" | "ready" | "unavailable" = "locked";
const listeners = new Set<(v: boolean) => void>(), musicListeners = new Set<(v: boolean) => void>();
const statusListeners = new Set<(v: typeof status) => void>();
const celebrations = new Set<string>();
let pendingCelebration: string | null = null;

export const isSoundOn = () => enabled;
export const isMusicOn = () => musicEnabled;
export const getAudioStatus = () => status;
const persist = (key: string, value: boolean) => { try { localStorage.setItem(key, value ? "on" : "off"); } catch { /* Private browsing can deny storage. */ } };
export function onSoundChange(fn: (v: boolean) => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export function onMusicChange(fn: (v: boolean) => void) { musicListeners.add(fn); return () => { musicListeners.delete(fn); }; }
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
export const sfx = {
  slice: () => blip(660, .09, "sawtooth"),
  tick: () => blip(880, .05, "square", .04),
  go: () => blip(520, .25, "triangle", .08),
  good: () => { blip(523, .1, "triangle"); setTimeout(() => blip(784, .15, "triangle"), 90); },
  bad: () => blip(160, .2, "sawtooth"),
  thud: () => blip(120, .07, "square", .08),
  step: () => blip(300, .03, "square", .025),
  transition: () => { blip(330, .3, "sine", .06); blip(660, .4, "triangle", .04); },
};
