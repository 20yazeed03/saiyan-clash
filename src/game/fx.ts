export interface Particle { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; size: number; color: string; }

export class FxSystem {
  particles: Particle[] = [];
  afterimages: { x: number; y: number; dir: number; life: number; maxLife: number; alpha: number }[] = [];
  rings: { x: number; y: number; r: number; maxR: number; life: number; maxLife: number; color: string }[] = [];
  texts: { x: number; y: number; text: string; life: number; maxLife: number; color: string; vy: number }[] = [];
  flashes: { life: number; maxLife: number; color: string; alpha: number }[] = [];

  update(dt: number) {
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 400 * dt; p.life -= dt; }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const a of this.afterimages) a.life -= dt;
    this.afterimages = this.afterimages.filter(a => a.life > 0);
    for (const r of this.rings) { r.r += (r.maxR - r.r) * 0.12; r.life -= dt; }
    this.rings = this.rings.filter(r => r.life > 0);
    for (const t of this.texts) { t.y += t.vy * dt; t.life -= dt; }
    this.texts = this.texts.filter(t => t.life > 0);
    for (const f of this.flashes) f.life -= dt;
    this.flashes = this.flashes.filter(f => f.life > 0);
  }

  spark(x: number, y: number, color: string, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 200;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: 0.4 + Math.random() * 0.3, maxLife: 0.7, size: 2 + Math.random() * 3, color });
    }
  }
  ring(x: number, y: number, color: string, maxR = 80) {
    this.rings.push({ x, y, r: 4, maxR, life: 0.5, maxLife: 0.5, color });
  }
  text(x: number, y: number, text: string, color = '#fff') {
    this.texts.push({ x, y, text, life: 0.9, maxLife: 0.9, color, vy: -60 });
  }
  flash(color: string, alpha = 0.6) { this.flashes.push({ life: 0.18, maxLife: 0.18, color, alpha }); }
  afterimage(x: number, y: number, dir: number) { this.afterimages.push({ x, y, dir, life: 0.25, maxLife: 0.25, alpha: 0.7 }); }
}
