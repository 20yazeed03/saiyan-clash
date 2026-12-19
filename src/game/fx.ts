import { rand, randInt, clamp } from './constants';
import { clonePose, drawRig, lookFor } from './character';
import type { FighterId, Pose } from './types';

type ParticleKind = 'spark' | 'dust' | 'ember' | 'debris' | 'ring' | 'smoke' | 'orb' | 'streak';

interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  grow: number;
  color: string;
  color2?: string;
  gravity: number;
  drag: number;
  rot: number;
  vr: number;
  additive: boolean;
  alpha: number;
}

interface Afterimage {
  id: FighterId;
  x: number;
  y: number;
  dir: number;
  pose: Pose;
  color: string;
  life: number;
  maxLife: number;
  alpha: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  stroke: string;
}

interface SpeedLine {
  x: number;
  y: number;
  len: number;
  angle: number;
  width: number;
  color: string;
  life: number;
  maxLife: number;
  alpha: number;
}

export interface ScreenFlash {
  color: string;
  life: number;
  maxLife: number;
  alpha: number;
}

const MAX_PARTICLES = 520;

export class FXManager {
  particles: Particle[] = [];
  afterimages: Afterimage[] = [];
  texts: FloatingText[] = [];
  speedLines: SpeedLine[] = [];
  flashes: ScreenFlash[] = [];

  clear() {
    this.particles.length = 0;
    this.afterimages.length = 0;
    this.texts.length = 0;
    this.speedLines.length = 0;
    this.flashes.length = 0;
  }

  private push(p: Particle) {
    if (this.particles.length >= MAX_PARTICLES) {
      // Drop the oldest non-essential particle.
      let idx = 0;
      for (let i = 0; i < this.particles.length; i++) {
        if (this.particles[i].kind !== 'ring') {
          idx = i;
          break;
        }
      }
      this.particles.splice(idx, 1);
    }
    this.particles.push(p);
  }

  /* ------------------------------------------------------------ */
  /*  Spawners                                                     */
  /* ------------------------------------------------------------ */

  dust(x: number, y: number, dir: number, count = 8, power = 1, color = '#e6b77b') {
    for (let i = 0; i < count; i++) {
      const a = rand(-0.8, 0.8);
      this.push({
        kind: 'dust',
        x: x + rand(-16, 18),
        y: y - rand(0, 6),
        vx: dir * rand(40, 210) * power * Math.cos(a) + rand(-25, 25),
        vy: -rand(10, 95) * power,
        life: rand(0.35, 0.8),
        maxLife: 0.8,
        size: rand(6, 15) * (0.7 + power * 0.3),
        grow: rand(25, 55),
        color,
        gravity: -18,
        drag: 2.6,
        rot: rand(0, 6.28),
        vr: rand(-2, 2),
        additive: false,
        alpha: rand(0.35, 0.62),
      });
    }
  }

  debris(x: number, y: number, dir: number, count = 7, power = 1, color = '#8d6645') {
    for (let i = 0; i < count; i++) {
      this.push({
        kind: 'debris',
        x: x + rand(-24, 30),
        y: y - rand(0, 10),
        vx: dir * rand(50, 280) * power + rand(-60, 60),
        vy: -rand(130, 420) * power,
        life: rand(0.6, 1.15),
        maxLife: 1.15,
        size: rand(3, 8),
        grow: 0,
        color: Math.random() < 0.35 ? '#c59462' : color,
        gravity: 980,
        drag: 0.5,
        rot: rand(0, 6.28),
        vr: rand(-12, 12),
        additive: false,
        alpha: 1,
      });
    }
  }

  hitSpark(x: number, y: number, dir: number, heavy = false, color = '#ffe08a') {
    const n = heavy ? 22 : 11;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(120, heavy ? 600 : 380);
      this.push({
        kind: 'streak',
        x,
        y,
        vx: Math.cos(a) * sp + dir * (heavy ? 160 : 70),
        vy: Math.sin(a) * sp,
        life: rand(0.12, heavy ? 0.38 : 0.24),
        maxLife: 0.38,
        size: rand(2, heavy ? 4.6 : 3.2),
        grow: -3,
        color: Math.random() < 0.4 ? '#ffffff' : color,
        gravity: 150,
        drag: 3.2,
        rot: 0,
        vr: 0,
        additive: true,
        alpha: 1,
      });
    }
    this.ring(x, y, heavy ? 60 : 36, 'rgba(255,225,150,0.95)', heavy ? 0.3 : 0.2, heavy ? 5 : 3);
    this.flashAt(x, y, heavy ? 100 : 55, 'rgba(255,240,190,0.8)', 0.16);
    if (heavy) {
      this.dust(x, y + 90, -dir, 4, 0.6);
      this.debris(x, y + 80, -dir, 4, 0.8);
    }
  }

  blockSpark(x: number, y: number, dir: number) {
    for (let i = 0; i < 10; i++) {
      const a = rand(-1.1, 1.1);
      const sp = rand(110, 340);
      this.push({
        kind: 'streak',
        x,
        y,
        vx: Math.cos(a) * sp * dir + dir * 80,
        vy: Math.sin(a) * sp,
        life: rand(0.12, 0.26),
        maxLife: 0.26,
        size: rand(1.8, 3.2),
        grow: -2,
        color: Math.random() < 0.5 ? '#9fe8ff' : '#ffffff',
        gravity: 80,
        drag: 3.5,
        rot: 0,
        vr: 0,
        additive: true,
        alpha: 1,
      });
    }
    this.ring(x, y, 30, 'rgba(140,225,255,0.95)', 0.22, 3.5);
    this.flashAt(x, y, 46, 'rgba(150,225,255,0.6)', 0.14);
  }

  explosion(x: number, y: number, radius: number, color = '#ffb347', color2 = '#fff6cf', count = 36) {
    const n = Math.min(70, Math.round(count * (0.7 + radius / 140)));
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(80, radius * 4.6);
      const streak = Math.random() < 0.55;
      this.push({
        kind: streak ? 'streak' : 'ember',
        x: x + Math.cos(a) * rand(0, radius * 0.25),
        y: y + Math.sin(a) * rand(0, radius * 0.25),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life: rand(0.28, 0.85),
        maxLife: 0.85,
        size: rand(2, streak ? 6 : 8),
        grow: streak ? -4 : -9,
        color: Math.random() < 0.4 ? color2 : color,
        gravity: 70,
        drag: 2.1,
        rot: 0,
        vr: 0,
        additive: true,
        alpha: 1,
      });
    }
    for (let i = 0; i < Math.round(6 + radius * 0.06); i++) {
      this.push({
        kind: 'smoke',
        x: x + rand(-radius * 0.5, radius * 0.5),
        y: y + rand(-radius * 0.4, radius * 0.4),
        vx: rand(-45, 45),
        vy: rand(-85, -15),
        life: rand(0.6, 1.25),
        maxLife: 1.25,
        size: rand(radius * 0.22, radius * 0.45),
        grow: rand(20, 60),
        color: Math.random() < 0.5 ? '#6f5c52' : '#9a7c64',
        gravity: -25,
        drag: 1.5,
        rot: rand(0, 6.28),
        vr: rand(-0.6, 0.6),
        additive: false,
        alpha: 0.36,
      });
    }
    this.debris(x, y + radius * 0.35, 0, 6, 1.2);
    this.ring(x, y, radius * 1.15, color2, 0.34, Math.max(4, radius * 0.06));
    this.ring(x, y, radius * 0.7, color, 0.24, Math.max(3, radius * 0.04));
    this.flashAt(x, y, radius * 1.55, 'rgba(255,246,220,0.9)', 0.22);
  }

  ring(x: number, y: number, size: number, color: string, life = 0.28, width = 4) {
    this.push({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      life,
      maxLife: life,
      size: 6,
      grow: size / life,
      color,
      gravity: 0,
      drag: 0,
      rot: 0,
      vr: 0,
      additive: true,
      alpha: 1,
    });
  }

  /** Small translucent light ball (no ring) that fades quickly. */
  flashAt(x: number, y: number, size: number, color: string, life = 0.16) {
    this.push({
      kind: 'orb',
      x,
      y,
      vx: 0,
      vy: 0,
      life,
      maxLife: life,
      size,
      grow: -size * 0.6,
      color,
      gravity: 0,
      drag: 0,
      rot: 0,
      vr: 0,
      additive: true,
      alpha: 1,
    });
  }

  auraMote(x: number, y: number, color: string, color2: string, power = 1, spread = 26) {
    this.push({
      kind: 'ember',
      x: x + rand(-spread, spread),
      y: y + rand(-30, 30),
      vx: rand(-16, 16),
      vy: -rand(55, 150) * power,
      life: rand(0.3, 0.7),
      maxLife: 0.7,
      size: rand(1.8, 4.4),
      grow: -2,
      color: Math.random() < 0.5 ? color : color2,
      gravity: -20,
      drag: 0.8,
      rot: 0,
      vr: 0,
      additive: true,
      alpha: 0.9,
    });
  }

  sparkTrail(x: number, y: number, color: string, count = 2) {
    for (let i = 0; i < count; i++) {
      this.push({
        kind: 'ember',
        x: x + rand(-4, 4),
        y: y + rand(-4, 4),
        vx: rand(-20, 20),
        vy: rand(-30, 20),
        life: rand(0.18, 0.4),
        maxLife: 0.4,
        size: rand(2, 4.5),
        grow: -3,
        color,
        gravity: 0,
        drag: 2,
        rot: 0,
        vr: 0,
        additive: true,
        alpha: 0.9,
      });
    }
  }

  addAfterimage(f: { id: FighterId; x: number; y: number; dir: number; renderPose: Pose }, color: string, life = 0.22, alpha = 0.55) {
    if (this.afterimages.length > 16) this.afterimages.shift();
    this.afterimages.push({
      id: f.id,
      x: f.x,
      y: f.y,
      dir: f.dir,
      pose: clonePose(f.renderPose),
      color,
      life,
      maxLife: life,
      alpha,
    });
  }

  screenSpeedLines(dirX: number, viewW: number, viewH: number, count = 14, color = '#ffffff', alpha = 0.55, angleOverride?: number) {
    for (let i = 0; i < count; i++) {
      const side = Math.random() < 0.5 ? 0 : 1;
      const y = rand(50, viewH - 40);
      const len = rand(80, 220);
      const x = side ? viewW - rand(0, 120) : rand(0, 120);
      this.speedLines.push({
        x,
        y,
        len,
        angle: angleOverride ?? (dirX >= 0 ? 0 : Math.PI),
        width: rand(1.5, 4.2),
        color,
        life: rand(0.14, 0.3),
        maxLife: 0.3,
        alpha: alpha * rand(0.5, 1),
      });
    }
  }

  radialSpeedLines(cx: number, cy: number, viewW: number, viewH: number, count = 26, color = '#ffffff', alpha = 0.5) {
    const maxR = Math.hypot(viewW, viewH) * 0.6;
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const inner = rand(120, maxR * 0.75);
      const len = rand(60, 180);
      this.speedLines.push({
        x: cx + Math.cos(a) * (inner + len),
        y: cy + Math.sin(a) * (inner + len),
        len,
        angle: a + Math.PI,
        width: rand(1.6, 4),
        color,
        life: rand(0.14, 0.32),
        maxLife: 0.32,
        alpha: alpha * rand(0.5, 1),
      });
    }
  }

  screenFlash(color: string, alpha = 0.6, life = 0.22) {
    this.flashes.push({ color, life, maxLife: life, alpha });
  }

  text(x: number, y: number, text: string, color = '#ffffff', size = 26, life = 0.85, stroke = '#1a0b06') {
    this.texts.push({ x, y, vy: -46, text, color, size, life, maxLife: life, stroke });
  }

  /* ------------------------------------------------------------ */
  /*  Simulation                                                   */
  /* ------------------------------------------------------------ */

  update(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      if (p.drag > 0) {
        const d = Math.exp(-p.drag * dt);
        p.vx *= d;
        p.vy *= d;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.kind !== 'ring') p.size = Math.max(0.5, p.size + p.grow * dt);
      if (p.kind === 'debris' && p.y > 425) {
        p.y = 425;
        p.vy *= -0.35;
        p.vx *= 0.6;
        p.vr *= 0.5;
      }
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= Math.exp(-2.2 * dt);
      if (t.life <= 0) this.texts.splice(i, 1);
    }
    for (let i = this.speedLines.length - 1; i >= 0; i--) {
      const s = this.speedLines[i];
      s.life -= dt;
      if (s.life <= 0) this.speedLines.splice(i, 1);
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life -= dt;
      if (f.life <= 0) this.flashes.splice(i, 1);
    }
  }

  /* ------------------------------------------------------------ */
  /*  Drawing                                                      */
  /* ------------------------------------------------------------ */

  drawAfterimages(ctx: CanvasRenderingContext2D) {
    for (const a of this.afterimages) {
      const k = clamp(a.life / a.maxLife, 0, 1);
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.scale(a.dir, 1);
      drawRig(ctx, lookFor(a.id), a.pose, { silhouette: a.color, alpha: a.alpha * k * k });
      ctx.restore();
    }
  }

  /** Draw normal (non-additive) particles in world space. */
  drawWorldNormal(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      if (p.additive) continue;
      const k = clamp(p.life / p.maxLife, 0, 1);
      if (p.kind === 'dust' || p.kind === 'smoke') {
        ctx.globalAlpha = p.alpha * k;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (p.kind === 'smoke' ? 1.25 - k * 0.25 : 1), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'debris') {
        ctx.globalAlpha = clamp(k * 2.2, 0, 1);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = 'rgba(45,28,15,0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-p.size, -p.size * 0.5);
        ctx.lineTo(p.size * 0.8, -p.size * 0.8);
        ctx.lineTo(p.size, p.size * 0.5);
        ctx.lineTo(-p.size * 0.6, p.size * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Draw additive energy particles, rings and impacts in world space. */
  drawWorldAdditive(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      if (!p.additive) continue;
      const k = clamp(p.life / p.maxLife, 0, 1);
      const grow = p.kind === 'ring' ? 1 : 1;
      if (p.kind === 'streak') {
        const speed = Math.hypot(p.vx, p.vy) || 1;
        const tx = p.x - (p.vx / speed) * p.size * 9 * k;
        const ty = p.y - (p.vy / speed) * p.size * 9 * k;
        ctx.globalAlpha = clamp(k * 1.6, 0, 1) * p.alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * (0.5 + k * 0.5);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      } else if (p.kind === 'ring') {
        ctx.globalAlpha = clamp(k, 0, 1) * 0.95;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, p.size * 0.16);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size, p.size * 0.86, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'orb') {
        ctx.globalAlpha = k * p.alpha;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(1, p.size));
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, p.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, p.size), 0, Math.PI * 2);
        ctx.fill();
      } else {
        // ember / spark
        ctx.globalAlpha = clamp(k * 1.5, 0, 1) * p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.4, p.size * (0.4 + k * 0.6)), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  drawTexts(ctx: CanvasRenderingContext2D) {
    for (const t of this.texts) {
      const k = clamp(t.life / t.maxLife, 0, 1);
      const pop = 1 + (1 - clamp((t.maxLife - t.life) / 0.12, 0, 1)) * 0.35;
      ctx.save();
      ctx.globalAlpha = clamp(k * 2, 0, 1);
      ctx.translate(t.x, t.y);
      ctx.scale(pop, pop);
      ctx.font = `900 ${t.size}px "Arial Black", "Impact", "Trebuchet MS", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(4, t.size * 0.2);
      ctx.strokeStyle = t.stroke;
      ctx.lineJoin = 'round';
      ctx.strokeText(t.text, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 0, 0);
      ctx.restore();
    }
  }

  /** Screen-space overlays: speed lines and flashes. Call after restoring camera. */
  drawScreen(ctx: CanvasRenderingContext2D) {
    if (this.speedLines.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const s of this.speedLines) {
        const k = clamp(s.life / s.maxLife, 0, 1);
        ctx.globalAlpha = s.alpha * k;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.width;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x + Math.cos(s.angle) * s.len, s.y + Math.sin(s.angle) * s.len);
        ctx.stroke();
      }
      ctx.restore();
    }
    for (const f of this.flashes) {
      const k = clamp(f.life / f.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = f.alpha * k * k;
      ctx.fillStyle = f.color;
      ctx.fillRect(0, 0, 3000, 2000);
      ctx.restore();
    }
  }
}
