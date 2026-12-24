/** Original arcade sounds, synthesized locally: no downloads or paid audio API. */
export class AudioSynth {
  readonly master: GainNode;
  readonly music: GainNode;
  readonly effects: GainNode;
  private sources = new Map<AudioScheduledSourceNode, { nodes: AudioNode[]; bus: GainNode }>();
  private clap: AudioBuffer;
  private air: AudioBuffer;

  constructor(readonly context: AudioContext) {
    this.master = context.createGain();
    this.music = context.createGain();
    this.effects = context.createGain();
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 8;
    this.music.connect(this.master);
    this.effects.connect(this.master);
    this.master.connect(limiter).connect(context.destination);
    this.effects.gain.value = .7;
    this.clap = context.createBuffer(1, Math.floor(context.sampleRate * .13), context.sampleRate);
    const data = this.clap.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (context.sampleRate * .024));
    this.air = context.createBuffer(1, Math.floor(context.sampleRate * .4), context.sampleRate);
    const air = this.air.getChannelData(0);
    for (let i = 0; i < air.length; i++) air[i] = Math.random() * 2 - 1;
  }

  private track(source: AudioScheduledSourceNode, nodes: AudioNode[], bus: GainNode) {
    this.sources.set(source, { nodes, bus });
    source.onended = () => {
      nodes.forEach(n => n.disconnect());
      this.sources.delete(source);
    };
  }

  levels(on: boolean, musicOn: boolean) {
    const t = this.context.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(on ? .8 : 0, t);
    this.music.gain.setValueAtTime(musicOn ? .32 : 0, t);
  }

  tone(freq: number, at: number, duration: number, type: OscillatorType, volume: number, bus = this.effects, endFreq?: number) {
    const oscillator = this.context.createOscillator(), gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, at);
    if (endFreq) oscillator.frequency.exponentialRampToValueAtTime(endFreq, at + duration);
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + .006);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    oscillator.connect(gain).connect(bus);
    this.track(oscillator, [oscillator, gain], bus);
    oscillator.start(at);
    oscillator.stop(at + duration + .01);
  }

  noise(at: number, volume: number, pan = 0, bus = this.effects) {
    const source = this.context.createBufferSource(), gain = this.context.createGain();
    const filter = this.context.createBiquadFilter(), stereo = this.context.createStereoPanner();
    source.buffer = this.clap;
    filter.type = "bandpass";
    filter.frequency.value = 1900 + Math.abs(pan) * 1600;
    filter.Q.value = .6;
    stereo.pan.value = pan;
    gain.gain.setValueAtTime(volume, at);
    source.connect(filter).connect(gain).connect(stereo).connect(bus);
    this.track(source, [source, filter, gain, stereo], bus);
    source.start(at);
  }

  /** Filtered noise sweeping between two pitches: blade in the air, wet flesh, card on a table. */
  sweep(at: number, from: number, to: number, duration: number, volume: number, q = 1, pan = 0, bus = this.effects) {
    const source = this.context.createBufferSource(), gain = this.context.createGain();
    const filter = this.context.createBiquadFilter(), stereo = this.context.createStereoPanner();
    source.buffer = this.air;
    filter.type = "bandpass";
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + duration);
    stereo.pan.value = pan;
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + Math.min(.012, duration / 3));
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    source.connect(filter).connect(gain).connect(stereo).connect(bus);
    this.track(source, [source, filter, gain, stereo], bus);
    source.start(at);
    source.stop(at + duration + .01);
  }

  applause() {
    const start = this.context.currentTime + .02;
    // Staggered claps from an audience, with a short room echo and a fade-out.
    for (let i = 0; i < 72; i++) {
      const offset = i / 24 + Math.random() * .045;
      const volume = .18 * Math.min(1, (offset + .2) / .4) * Math.min(1, (3.2 - offset) / .7);
      const pan = Math.random() * 1.7 - .85;
      this.noise(start + offset, volume, pan);
      this.noise(start + offset + .045, volume * .22, -pan);
    }
    [72, 76, 79, 84].forEach((note, i) => this.tone(midi(note), start + i * .13, .3, "triangle", .07));
  }

  stop(bus?: GainNode) {
    // Nodes scheduled in advance must not leak into a later scene or after mute.
    for (const [source, { nodes, bus: sourceBus }] of [...this.sources]) {
      if (bus && sourceBus !== bus) continue;
      source.onended = null;
      try { source.stop(); } catch { /* already ended */ }
      nodes.forEach(n => n.disconnect());
      this.sources.delete(source);
    }
  }
}

export const midi = (note: number) => 440 * 2 ** ((note - 69) / 12);
