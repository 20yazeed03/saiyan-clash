/**
 * Fully synthesised audio: no external sound files are required.
 * Every impact, beam, charge and UI cue is generated with the Web Audio API.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private musicEnabled = true;
  private musicPlaying = false;
  private musicStep = 0;
  private nextNoteTime = 0;
  private lastChargeAt = 0;
  private chargeStep = 0;

  get isMuted() {
    return this.muted;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const Ctor: typeof AudioContext =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.master);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.16;
      this.musicGain.connect(this.master);

      const len = Math.floor(this.ctx.sampleRate * 1.2);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
      this.nextNoteTime = this.ctx.currentTime + 0.05;
    } catch {
      this.ctx = null;
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.03);
    }
  }

  setMusicEnabled(on: boolean) {
    this.musicEnabled = on;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(on ? 0.16 : 0, this.ctx.currentTime, 0.15);
    }
  }

  startMusic() {
    this.musicPlaying = true;
    if (this.ctx) this.nextNoteTime = Math.max(this.nextNoteTime, this.ctx.currentTime + 0.06);
  }

  stopMusic() {
    this.musicPlaying = false;
  }

  /** Call every frame. Schedules a small original heroic loop just ahead of time. */
  updateMusic() {
    const ctx = this.ctx;
    if (!ctx || !this.musicPlaying || !this.musicEnabled || ctx.state !== 'running') return;
    const stepDur = 0.15625; // 16th notes at ~96 BPM
    let guard = 0;
    while (this.nextNoteTime < ctx.currentTime + 0.18 && guard++ < 12) {
      this.scheduleStep(this.musicStep, this.nextNoteTime, stepDur);
      this.musicStep = (this.musicStep + 1) % 64;
      this.nextNoteTime += stepDur;
    }
  }

  private scheduleStep(step: number, t: number, dur: number) {
    // Four bars: Am - F - C - G, a simple driving battle theme.
    const roots = [110, 87.31, 130.81, 98.0];
    const root = roots[Math.floor(step / 16) % 4];
    const barStep = step % 16;
    if (barStep % 4 === 0) this.kick(t, 0.55);
    if (barStep === 4 || barStep === 12) this.snare(t, 0.22);
    if (barStep % 2 === 1) this.hat(t, 0.06);

    // Driving bass (eighth notes) with octave lift.
    if (barStep % 2 === 0) {
      const octave = barStep % 8 === 6 ? 2 : 1;
      this.tone(root * octave, 'sawtooth', t, dur * 2.6, 0.11, 450, this.musicGain!);
    }
    // Sparse lead arpeggio.
    const arp = [0, 3, 7, 12, 10, 7, 5, 7];
    if (barStep % 2 === 0 && step >= 16) {
      const semi = arp[(barStep / 2) % 8];
      const freq = root * 4 * Math.pow(2, semi / 12);
      this.tone(freq, 'triangle', t, dur * 1.8, 0.035, 3000, this.musicGain!);
    }
  }

  private tone(
    freq: number,
    type: OscillatorType,
    t: number,
    dur: number,
    vol: number,
    cutoff = 6000,
    dest: AudioNode = this.sfxGain!,
    endFreq?: number
  ) {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (endFreq !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(f).connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private noise(
    t: number,
    dur: number,
    vol: number,
    filterType: BiquadFilterType,
    f0: number,
    f1?: number,
    dest: AudioNode = this.sfxGain!,
    q = 0.8
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== undefined) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random() * 0.4);
    src.stop(t + dur + 0.03);
  }

  private kick(t: number, vol: number) {
    this.tone(130, 'sine', t, 0.16, vol, 900, this.musicGain!, 42);
  }
  private snare(t: number, vol: number) {
    this.noise(t, 0.13, vol, 'highpass', 1200, undefined, this.musicGain!);
  }
  private hat(t: number, vol: number) {
    this.noise(t, 0.035, vol, 'highpass', 7000, undefined, this.musicGain!);
  }

  private now(): number | null {
    const ctx = this.ctx;
    if (!ctx || this.muted) return null;
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx.currentTime;
  }

  click() {
    const t = this.now();
    if (t === null) return;
    this.tone(740, 'triangle', t, 0.07, 0.14, 5000, this.sfxGain!, 1020);
  }

  punch(heavy = false) {
    const t = this.now();
    if (t === null) return;
    this.noise(t, heavy ? 0.22 : 0.11, heavy ? 0.5 : 0.32, 'bandpass', heavy ? 520 : 850, heavy ? 160 : 300, this.sfxGain!, 1.1);
    this.tone(heavy ? 95 : 130, 'sine', t, heavy ? 0.2 : 0.09, heavy ? 0.55 : 0.32, 900, this.sfxGain!, 42);
    if (heavy) this.tone(190, 'square', t, 0.1, 0.1, 1200, this.sfxGain!, 60);
  }

  hit(big = false) {
    const t = this.now();
    if (t === null) return;
    this.punch(big);
    this.noise(t + 0.01, big ? 0.3 : 0.12, big ? 0.45 : 0.25, 'highpass', big ? 1500 : 2400, 600, this.sfxGain!);
    this.tone(big ? 62 : 80, 'triangle', t, big ? 0.34 : 0.12, big ? 0.55 : 0.3, 700, this.sfxGain!, 34);
  }

  block() {
    const t = this.now();
    if (t === null) return;
    this.tone(1250, 'triangle', t, 0.16, 0.22, 6000, this.sfxGain!, 820);
    this.tone(1880, 'sine', t, 0.1, 0.12, 6000, this.sfxGain!, 1400);
    this.noise(t, 0.08, 0.18, 'highpass', 3200, undefined, this.sfxGain!);
  }

  whoosh(power = 1) {
    const t = this.now();
    if (t === null) return;
    this.noise(t, 0.16, 0.28 * power, 'bandpass', 500, 1900, this.sfxGain!, 1.2);
  }

  dash() {
    const t = this.now();
    if (t === null) return;
    this.noise(t, 0.24, 0.46, 'bandpass', 320, 2600, this.sfxGain!, 1.3);
    this.tone(180, 'sawtooth', t, 0.2, 0.14, 1400, this.sfxGain!, 560);
  }

  jump() {
    const t = this.now();
    if (t === null) return;
    this.noise(t, 0.13, 0.18, 'bandpass', 400, 1300, this.sfxGain!, 1.2);
    this.tone(220, 'sine', t, 0.14, 0.12, 1600, this.sfxGain!, 460);
  }

  land() {
    const t = this.now();
    if (t === null) return;
    this.noise(t, 0.14, 0.3, 'lowpass', 700, 150, this.sfxGain!);
    this.tone(72, 'sine', t, 0.14, 0.32, 500, this.sfxGain!, 38);
  }

  kiBlast() {
    const t = this.now();
    if (t === null) return;
    this.tone(980, 'sawtooth', t, 0.24, 0.16, 3800, this.sfxGain!, 240);
    this.noise(t, 0.2, 0.22, 'bandpass', 2200, 600, this.sfxGain!, 2.0);
  }

  /** Called repeatedly while charging; pitch climbs with the charge level. */
  chargeTick(level: number) {
    const t = this.now();
    if (t === null) return;
    if (t - this.lastChargeAt < 0.085) return;
    this.lastChargeAt = t;
    this.chargeStep++;
    const base = 150 + level * 280 + (this.chargeStep % 4) * 14;
    this.tone(base, 'sawtooth', t, 0.1, 0.07 + level * 0.06, 1500 + level * 2200, this.sfxGain!, base * 1.6);
    if (this.chargeStep % 3 === 0) this.noise(t, 0.1, 0.06 + level * 0.06, 'bandpass', 500 + level * 2000, 1500 + level * 3000, this.sfxGain!, 1.4);
  }

  chargeBurst(color: 'blue' | 'purple' | 'red' | 'gold' = 'blue') {
    const t = this.now();
    if (t === null) return;
    const base = color === 'red' ? 240 : color === 'purple' ? 160 : color === 'gold' ? 300 : 200;
    this.noise(t, 0.5, 0.42, 'bandpass', base, 2400, this.sfxGain!, 0.9);
    this.tone(base, 'sawtooth', t, 0.55, 0.22, 1800, this.sfxGain!, base * 4.2);
    this.tone(base * 1.5, 'sine', t + 0.05, 0.5, 0.16, 4200, this.sfxGain!, base * 5);
  }

  kaioken() {
    const t = this.now();
    if (t === null) return;
    this.tone(90, 'sawtooth', t, 0.6, 0.3, 1400, this.sfxGain!, 620);
    this.noise(t, 0.55, 0.42, 'bandpass', 300, 3200, this.sfxGain!, 1.1);
    this.tone(1200, 'triangle', t + 0.08, 0.45, 0.14, 6000, this.sfxGain!, 260);
  }

  beamStart(power: 'galick' | 'final' | 'spirit') {
    const t = this.now();
    if (t === null) return;
    if (power === 'galick') {
      this.tone(180, 'sawtooth', t, 0.75, 0.26, 1800, this.sfxGain!, 420);
      this.noise(t, 0.9, 0.42, 'bandpass', 700, 1800, this.sfxGain!, 0.7);
    } else if (power === 'final') {
      this.tone(70, 'sawtooth', t, 1.0, 0.36, 1400, this.sfxGain!, 220);
      this.noise(t, 1.1, 0.55, 'bandpass', 500, 2800, this.sfxGain!, 0.8);
      this.tone(1400, 'sawtooth', t + 0.05, 0.9, 0.12, 5000, this.sfxGain!, 320);
    } else {
      this.tone(330, 'sine', t, 0.7, 0.2, 4000, this.sfxGain!, 880);
      this.noise(t, 0.6, 0.28, 'bandpass', 900, 2600, this.sfxGain!, 1.2);
    }
  }

  explosion(big = false) {
    const t = this.now();
    if (t === null) return;
    this.noise(t, big ? 1.15 : 0.5, big ? 0.7 : 0.5, 'lowpass', big ? 1500 : 1800, big ? 70 : 140, this.sfxGain!, 0.6);
    this.tone(big ? 48 : 68, 'sine', t, big ? 1.0 : 0.45, big ? 0.7 : 0.5, 700, this.sfxGain!, 26);
    if (big) {
      this.noise(t + 0.05, 0.8, 0.32, 'bandpass', 1800, 380, this.sfxGain!, 0.9);
      this.tone(110, 'sawtooth', t, 0.5, 0.18, 900, this.sfxGain!, 36);
    }
  }

  clashStart() {
    const t = this.now();
    if (t === null) return;
    this.tone(880, 'square', t, 0.16, 0.18, 5000, this.sfxGain!);
    this.tone(1174.7, 'square', t + 0.13, 0.22, 0.18, 5000, this.sfxGain!);
    this.tone(1760, 'square', t + 0.28, 0.5, 0.2, 6000, this.sfxGain!);
    this.noise(t, 0.8, 0.34, 'bandpass', 500, 3600, this.sfxGain!, 0.8);
    this.tone(60, 'sine', t, 0.8, 0.45, 600, this.sfxGain!, 30);
  }

  clashPunch(heavy = false) {
    const t = this.now();
    if (t === null) return;
    this.noise(t, heavy ? 0.08 : 0.045, heavy ? 0.36 : 0.2, 'bandpass', heavy ? 700 : 1300, 500, this.sfxGain!, 1.2);
    this.tone(heavy ? 110 : 170, 'square', t, 0.05, 0.12, 1500, this.sfxGain!, 70);
  }

  clashWin() {
    const t = this.now();
    if (t === null) return;
    this.tone(392, 'sawtooth', t, 0.5, 0.18, 2600, this.sfxGain!, 784);
    this.tone(587.3, 'sawtooth', t + 0.08, 0.55, 0.16, 3000, this.sfxGain!, 1174.7);
    this.noise(t, 0.7, 0.4, 'bandpass', 2400, 500, this.sfxGain!, 0.9);
  }

  ko() {
    const t = this.now();
    if (t === null) return;
    this.tone(55, 'sine', t, 1.4, 0.6, 500, this.sfxGain!, 24);
    this.noise(t, 1.5, 0.5, 'lowpass', 2200, 80, this.sfxGain!, 0.6);
    this.tone(220, 'sawtooth', t, 0.9, 0.14, 1400, this.sfxGain!, 44);
  }

  victory() {
    const t = this.now();
    if (t === null) return;
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, 'square', t + i * 0.13, 0.36, 0.13, 3600, this.sfxGain!);
      this.tone(n / 2, 'triangle', t + i * 0.13, 0.42, 0.16, 2200, this.sfxGain!);
    });
  }

  defeat() {
    const t = this.now();
    if (t === null) return;
    const notes = [329.63, 293.66, 246.94, 196.0];
    notes.forEach((n, i) => this.tone(n, 'triangle', t + i * 0.2, 0.5, 0.16, 1800, this.sfxGain!));
  }

  denied() {
    const t = this.now();
    if (t === null) return;
    this.tone(150, 'square', t, 0.12, 0.12, 900, this.sfxGain!, 90);
  }
}
