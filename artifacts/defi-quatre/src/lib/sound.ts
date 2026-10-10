let ctx: AudioContext | null = null;
let enabled = typeof localStorage !== "undefined" ? localStorage.getItem("defi4.sound") !== "off" : true;
const listeners = new Set<(v: boolean) => void>();

export function isSoundOn() {
  return enabled;
}
export function setSound(v: boolean) {
  enabled = v;
  localStorage.setItem("defi4.sound", v ? "on" : "off");
  listeners.forEach((l) => l(v));
}
export function onSoundChange(l: (v: boolean) => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function blip(freq = 440, dur = 0.08, type: OscillatorType = "square", vol = 0.05) {
  if (!enabled) return;
  try {
    ctx = ctx ?? new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(freq * 1.6, ctx.currentTime + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch {
    /* audio unavailable */
  }
}
export const sfx = {
  slice: () => blip(660, 0.09, "sawtooth"),
  tick: () => blip(880, 0.05, "square", 0.04),
  go: () => blip(520, 0.25, "triangle", 0.08),
  good: () => { blip(523, 0.1, "triangle"); setTimeout(() => blip(784, 0.15, "triangle"), 90); },
  bad: () => blip(160, 0.2, "sawtooth"),
  thud: () => blip(120, 0.07, "square", 0.08),
  step: () => blip(300, 0.03, "square", 0.025),
};
