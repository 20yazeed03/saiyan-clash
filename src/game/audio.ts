export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private muted = false;
  private musicEnabled = true;
  private musicTimer: number | null = null;
  private unlocked = false;

  unlock() {
    if (this.unlocked) return;
    try {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.6;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.35;
      this.musicGain.connect(this.master);
      this.unlocked = true;
      this.startMusic();
    } catch { /* ignore */ }
  }

  setMuted(m: boolean) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.6; }
  setMusicEnabled(e: boolean) { this.musicEnabled = e; if (this.musicGain) this.musicGain.gain.value = e ? 0.35 : 0; }

  click() { this.beep(880, 0.06, 0.12); }
  punch() { this.beep(220, 0.08, 0.18); }
  block() { this.beep(330, 0.1, 0.15); }
  blast() { this.sweep(600, 200, 0.18); }
  charge() { this.beep(440, 0.05, 0.1); }
  dash() { this.sweep(300, 900, 0.15); }
  clash() { this.beep(660, 0.2, 0.25); }
  ko() { this.sweep(400, 80, 0.6); }

  private beep(freq: number, dur: number, vol: number) {
    if (!this.ctx || !this.master || this.muted) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.value = freq;
    o.type = 'square';
    g.gain.value = vol;
    o.connect(g); g.connect(this.master);
    o.start(); o.stop(this.ctx.currentTime + dur);
  }
  private sweep(f0: number, f1: number, dur: number) {
    if (!this.ctx || !this.master || this.muted) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(f0, this.ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), this.ctx.currentTime + dur);
    g.gain.value = 0.2;
    o.connect(g); g.connect(this.master);
    o.start(); o.stop(this.ctx.currentTime + dur);
  }

  startMusic() {
    if (!this.ctx || !this.musicGain || !this.musicEnabled) return;
    if (this.musicTimer) return;
    const notes = [220, 247, 262, 294, 330, 349, 392, 440];
    let i = 0;
    const tick = () => {
      if (!this.ctx || !this.musicGain || !this.musicEnabled) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = notes[i % notes.length];
      g.gain.value = 0.08;
      o.connect(g); g.connect(this.musicGain);
      o.start(); o.stop(this.ctx.currentTime + 0.18);
      i++;
      this.musicTimer = window.setTimeout(tick, 220);
    };
    tick();
  }
  stopMusic() { if (this.musicTimer) { clearTimeout(this.musicTimer); this.musicTimer = null; } }
}
