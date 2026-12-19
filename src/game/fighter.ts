import {
  GROUND_Y,
  MAX_HP,
  MAX_KI,
  WORLD_MAX,
  WORLD_MIN,
  clamp,
  lerp,
  damp,
} from './constants';
import {
  CharacterLook,
  blendPose,
  clonePose,
  drawRig,
  lookFor,
  makePose,
} from './character';
import { computeTargetPose, COMBO_DURATIONS, type PoseContext } from './poses';
import type { FighterId, FighterState, Pose } from './types';

export type AuraKind = 'none' | 'ki' | 'kaioken' | 'galick' | 'spirit' | 'final' | 'dash' | 'fly' | 'victory';

export interface AuraConfig {
  kind: AuraKind;
  color: string;
  color2: string;
  power: number;
}

const D2R = Math.PI / 180;

export class Fighter {
  readonly idx: number;
  readonly id: FighterId;
  readonly look: CharacterLook;
  name: string;

  x = 0;
  y = GROUND_Y;
  vx = 0;
  vy = 0;
  dir: 1 | -1 = 1;
  onGround = true;

  hp = MAX_HP;
  ki = 55;

  state: FighterState = 'idle';
  stateTime = 0;
  animTime = 0;

  // Punch combo.
  attackIndex = 0;
  attackDuration = COMBO_DURATIONS[0];
  attackHitDone = false;
  lastHitBlocked = false;
  comboQueued = false;
  chainTimer = 0;
  comboCount = 0;
  comboTimer = 0;
  maxCombo = 0;

  // Dash.
  dashCooldown = 0;
  dashDirX = 1;
  dashDirY = 0;
  airDashesLeft = 1;

  // Damage / status.
  hurtDuration = 0.24;
  hitFlash = 0;
  guardFlash = 0;
  invuln = 0;
  superArmor = false;
  blocking = false;
  downCount = 0;
  chargePulse = 0;

  // Flags reset on state entry.
  fired = false;
  hitDone = false;
  evolved = false;

  // Stats.
  damageDealt = 0;
  clashesWon = 0;
  lastDashTime = -99;
  lastUltTime = -99;

  // Flight / pose.
  flyKind: PoseContext['flyKind'] = 'hover';
  renderPose: Pose = makePose();
  targetPose: Pose = makePose();
  poseInit = false;

  // Temporary animation values driven by the game.
  chargingKi = false;

  constructor(id: FighterId, idx: number) {
    this.id = id;
    this.idx = idx;
    this.look = lookFor(id);
    this.name = this.look.name;
    this.reset(0, 1, 55);
  }

  reset(x: number, dir: 1 | -1, ki: number) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.dir = dir;
    this.onGround = true;
    this.hp = MAX_HP;
    this.ki = ki;
    this.state = 'idle';
    this.stateTime = 0;
    this.animTime = Math.random() * 4;
    this.attackIndex = 0;
    this.attackDuration = COMBO_DURATIONS[0];
    this.attackHitDone = false;
    this.lastHitBlocked = false;
    this.comboQueued = false;
    this.chainTimer = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.dashCooldown = 0;
    this.dashDirX = dir;
    this.dashDirY = 0;
    this.airDashesLeft = 1;
    this.hurtDuration = 0.24;
    this.hitFlash = 0;
    this.guardFlash = 0;
    this.invuln = 0;
    this.superArmor = false;
    this.blocking = false;
    this.downCount = 0;
    this.chargePulse = 0;
    this.fired = false;
    this.hitDone = false;
    this.evolved = false;
    this.damageDealt = 0;
    this.clashesWon = 0;
    this.lastDashTime = -99;
    this.lastUltTime = -99;
    this.flyKind = 'hover';
    this.chargingKi = false;
    this.poseInit = false;
    this.renderPose = computeTargetPose(this.poseContext());
    this.targetPose = clonePose(this.renderPose);
  }

  setState(state: FighterState) {
    this.state = state;
    this.stateTime = 0;
    this.fired = false;
    this.hitDone = false;
    this.evolved = false;
    if (state !== 'punch') {
      this.attackHitDone = false;
    }
  }

  poseContext(): PoseContext {
    return {
      id: this.id,
      state: this.state,
      stateTime: this.stateTime,
      animTime: this.animTime,
      onGround: this.onGround,
      vx: this.vx,
      vy: this.vy,
      attackIndex: this.attackIndex,
      attackDuration: this.attackDuration,
      flyKind: this.flyKind,
      down: this.state === 'down',
    };
  }

  updatePose(dt: number) {
    this.animTime += dt;
    this.targetPose = computeTargetPose(this.poseContext());
    if (!this.poseInit) {
      this.renderPose = clonePose(this.targetPose);
      this.poseInit = true;
      return;
    }
    const rate = this.state === 'punch' || this.state === 'superKaiokenStrike' ? 34 : this.state === 'down' ? 24 : 22;
    const k = 1 - Math.exp(-rate * dt);
    blendPose(this.renderPose, this.targetPose, k);
  }

  /** True when the fighter is locked in an action and cannot accept normal movement input. */
  isBusy(): boolean {
    const s = this.state;
    return (
      s === 'punch' ||
      s === 'dash' ||
      s === 'land' ||
      s === 'kiBlast' ||
      s === 'hurt' ||
      s === 'launched' ||
      s === 'down' ||
      s === 'recover' ||
      s.startsWith('super') ||
      s.startsWith('ult') ||
      s === 'clash' ||
      s === 'victory' ||
      s === 'defeat'
    );
  }

  isKO() {
    return this.hp <= 0;
  }

  invulnerable(): boolean {
    return this.invuln > 0 || this.state === 'down' || this.state === 'recover' || this.state === 'defeat' || this.clashesWon < 0;
  }

  hurtbox(): { x: number; y: number; w: number; h: number } {
    if (this.state === 'down') {
      return { x: this.x - 82, y: this.y - 34, w: 164, h: 36 };
    }
    const top = this.y - 168;
    return { x: this.x - 34, y: top, w: 68, h: 166 };
  }

  /** World position of the attacking hand (used for hit sparks and projectile origins). */
  handWorld(front = true): { x: number; y: number } {
    const p = this.renderPose;
    const torso = p.torso * D2R;
    const rot = (x: number, y: number, a: number) => ({
      x: x * Math.cos(a) - y * Math.sin(a),
      y: x * Math.sin(a) + y * Math.cos(a),
    });
    const chest = { x: p.hipX + 44 * Math.sin(torso), y: p.hipY - 44 * Math.cos(torso) };
    const shOff = rot(front ? 5 : -6, 3, torso);
    const sh = { x: chest.x + shOff.x, y: chest.y + shOff.y };
    const a1 = (front ? p.armFrontUpper : p.armBackUpper) * D2R;
    const a2 = (front ? p.armFrontFore : p.armBackFore) * D2R;
    const elbow = { x: sh.x + Math.sin(a1) * 25, y: sh.y + Math.cos(a1) * 25 };
    const wrist = { x: elbow.x + Math.sin(a2) * 23, y: elbow.y + Math.cos(a2) * 23 };
    return { x: this.x + this.dir * wrist.x, y: this.y + wrist.y };
  }

  auraConfig(): AuraConfig {
    const l = this.look;
    switch (this.state) {
      case 'charge':
        return { kind: 'ki', color: l.blast, color2: l.blastCore, power: 0.92 };
      case 'superKaiokenCharge':
        return { kind: 'kaioken', color: '#ff1a1a', color2: '#ff5a2a', power: 1.2 };
      case 'superKaiokenDash':
        return { kind: 'kaioken', color: '#ff1e1e', color2: '#ff6a30', power: 1.1 };
      case 'superKaiokenStrike':
        return { kind: 'kaioken', color: '#ff1414', color2: '#ffb03a', power: 1.34 };
      case 'superKaiokenRecover':
        return { kind: 'kaioken', color: '#ff2a20', color2: '#ff7a3a', power: 0.5 };
      case 'superGalickCharge':
        return { kind: 'galick', color: '#7a1fff', color2: '#c77dff', power: 1.1 };
      case 'superGalickFire':
        return { kind: 'galick', color: '#8a2bff', color2: '#d99bff', power: 1.22 };
      case 'superGalickRecover':
        return { kind: 'galick', color: '#7a1fff', color2: '#c77dff', power: 0.45 };
      case 'ultSpiritGather':
      case 'ultSpiritForm':
      case 'ultSpiritLaunch':
        return { kind: 'spirit', color: '#2f9bff', color2: '#bfeeff', power: 1.16 };
      case 'ultSpiritRecover':
        return { kind: 'spirit', color: '#4fb9ff', color2: '#e8fbff', power: 0.45 };
      case 'ultFinalStance':
        return { kind: 'final', color: '#ffcc33', color2: '#fff7cc', power: 0.85 };
      case 'ultFinalGather':
      case 'ultFinalFire':
        return { kind: 'final', color: '#ffc926', color2: '#fffbe0', power: 1.25 };
      case 'ultFinalRecover':
        return { kind: 'final', color: '#ffcc33', color2: '#fff3b8', power: 0.45 };
      case 'dash':
        return { kind: 'dash', color: l.aura, color2: l.aura2, power: 0.85 };
      case 'fly':
        return { kind: 'fly', color: l.aura, color2: l.aura2, power: 0.42 };
      case 'jump':
      case 'fall':
        return { kind: 'fly', color: l.aura, color2: l.aura2, power: 0.24 };
      case 'run':
        return { kind: 'dash', color: l.aura, color2: l.aura2, power: 0.42 };
      case 'victory':
        return { kind: 'victory', color: l.aura, color2: l.aura2, power: 0.58 };
      case 'clash':
        return { kind: 'dash', color: l.aura, color2: l.aura2, power: 0.75 };
      default:
        return { kind: 'none', color: l.aura, color2: l.aura2, power: 0 };
    }
  }

  /** World-space shadow under the fighter; shrinks as the fighter rises. */
  drawShadow(ctx: CanvasRenderingContext2D) {
    const height = Math.max(0, GROUND_Y - this.y);
    const k = clamp(1 - height / 420, 0.28, 1);
    const rx = 62 * k;
    ctx.save();
    ctx.globalAlpha = 0.42 * k;
    const g = ctx.createRadialGradient(this.x, GROUND_Y + 3, 2, this.x, GROUND_Y + 3, rx);
    g.addColorStop(0, 'rgba(32,14,8,0.95)');
    g.addColorStop(0.55, 'rgba(38,18,10,0.6)');
    g.addColorStop(1, 'rgba(38,18,10,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(this.x, GROUND_Y + 3, rx, 13 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawAura(ctx: CanvasRenderingContext2D, time: number) {
    const cfg = this.auraConfig();
    if (cfg.kind === 'none' || cfg.power <= 0.02) return;
    const p = cfg.power;
    const big = cfg.kind === 'kaioken' || cfg.kind === 'galick' || cfg.kind === 'spirit' || cfg.kind === 'final' || cfg.kind === 'ki';
    const isDash = cfg.kind === 'dash';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Wide soft body glow.
    const cy = -96;
    const rx = isDash ? 68 : big ? 82 * p + 8 : 62;
    const ry = isDash ? 66 : big ? 120 * p + 8 : 96;
    const glow = ctx.createRadialGradient(0, cy, 8, 0, cy, ry);
    glow.addColorStop(0, this.hexA(cfg.color2, 0.34 * p));
    glow.addColorStop(0.42, this.hexA(cfg.color, 0.26 * p));
    glow.addColorStop(1, this.hexA(cfg.color, 0));
    ctx.save();
    ctx.translate(0, cy);
    ctx.scale(rx / ry, 1);
    ctx.translate(0, -cy);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, cy, ry, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (isDash) {
      // Forward speed wake for dashing / running.
      const n = 5;
      for (let i = 0; i < n; i++) {
        const yy = -118 + i * 22 + Math.sin(time * 30 + i) * 4;
        const len = (70 + (i % 3) * 28) * (0.6 + p);
        const grad = ctx.createLinearGradient(-len, yy, 16, yy);
        grad.addColorStop(0, this.hexA(cfg.color, 0));
        grad.addColorStop(0.65, this.hexA(cfg.color, 0.22 * p));
        grad.addColorStop(1, this.hexA(cfg.color2, 0.42 * p));
        ctx.strokeStyle = grad;
        ctx.lineWidth = 5 - (i % 2) * 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-len, yy);
        ctx.quadraticCurveTo(-len * 0.4, yy - 4, 14, yy + 2);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // Rising flame tongues (anime battle aura).
    const flames = big ? 10 : 6;
    const baseH = big ? 150 + 70 * p : 110;
    for (let i = 0; i < flames; i++) {
      const f = i / (flames - 1);
      const fx = -42 + f * 84;
      const centerK = 1 - Math.abs(f - 0.5) * 1.25;
      const h = baseH * (0.5 + centerK * 0.6) * (0.86 + 0.14 * Math.sin(time * (9 + i) + i * 2.1));
      const wob = Math.sin(time * (8 + i * 1.3) + i * 1.9) * 13;
      const w = (big ? 20 : 15) * (0.75 + centerK * 0.4);
      const tipX = fx + wob * (0.5 + centerK);
      const bottom = 2;
      const g = ctx.createLinearGradient(0, bottom, 0, bottom - h);
      g.addColorStop(0, this.hexA(cfg.color, 0.34 * p));
      g.addColorStop(0.35, this.hexA(cfg.color, 0.42 * p));
      g.addColorStop(0.72, this.hexA(cfg.color2, 0.3 * p));
      g.addColorStop(1, this.hexA(cfg.color2, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(fx - w, bottom);
      ctx.bezierCurveTo(fx - w * 1.5, bottom - h * 0.35, tipX - w * 0.3, bottom - h * 0.6, tipX, bottom - h);
      ctx.bezierCurveTo(tipX + w * 0.2, bottom - h * 0.58, fx + w * 1.5, bottom - h * 0.32, fx + w, bottom);
      ctx.closePath();
      ctx.fill();
    }

    // Ground energy ring for high-power auras.
    if (big && this.onGround) {
      const ringK = 0.65 + 0.35 * Math.sin(time * 12);
      ctx.strokeStyle = this.hexA(cfg.color2, 0.55 * p * ringK);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 1, 64 + 8 * ringK, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawShield(ctx: CanvasRenderingContext2D, time: number) {
    if (this.state !== 'block' && this.guardFlash <= 0) return;
    const flash = clamp(this.guardFlash * 5, 0, 1);
    const isBlock = this.state === 'block';
    const alpha = (isBlock ? 1 : flash) * (0.85 + flash * 0.5);
    const cx = this.x;
    const cy = this.y - 90;
    const r = 84 + flash * 6;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1.16);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, r * 0.32, 0, 0, r);
    g.addColorStop(0, 'rgba(90,200,255,0.02)');
    g.addColorStop(0.72, `rgba(70,160,255,${0.1 * alpha})`);
    g.addColorStop(0.93, `rgba(140,235,255,${0.34 * alpha})`);
    g.addColorStop(1, 'rgba(190,245,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Rim.
    ctx.strokeStyle = `rgba(165,236,255,${0.8 * alpha})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.93, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.38 * alpha})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, -0.6 + time * 0.7, 0.2 + time * 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.97, 2.2 - time * 0.5, 2.8 - time * 0.5);
    ctx.stroke();

    // Hex lattice.
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = `rgba(140,225,255,${(0.2 + flash * 0.35) * alpha})`;
    ctx.lineWidth = 1.15;
    const s = 21;
    const h = s * Math.sqrt(3) / 2;
    for (let row = -5; row <= 5; row++) {
      for (let col = -5; col <= 5; col++) {
        const hx = col * s * 1.5;
        const hy = row * h * 2 + (col % 2 === 0 ? 0 : h);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i;
          const px = hx + Math.cos(a) * s * 0.92;
          const py = hy + Math.sin(a) * s * 0.92;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.restore();
  }

  draw(ctx: CanvasRenderingContext2D, time: number) {
    // Aura behind body (mirrored so it leans with facing).
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.dir, 1);
    this.drawAura(ctx, time);
    ctx.restore();

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.dir, 1);
    drawRig(ctx, this.look, this.renderPose);
    if (this.hitFlash > 0.02) {
      drawRig(ctx, this.look, this.renderPose, {
        silhouette: '#ffffff',
        alpha: clamp(this.hitFlash * 1.2, 0, 0.82),
      });
    }
    ctx.restore();

    this.drawShield(ctx, time);
  }

  private hexA(hex: string, alpha: number): string {
    // Supports #rrggbb only; callers only pass literal hex colors.
    const h = hex.replace('#', '');
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `rgba(${r},${g},${b},${clamp(alpha, 0, 1)})`;
  }
}

/** Small helper used by the HUD / result screen. */
export function fighterGroundInfo(f: Fighter) {
  return { x: f.x, y: f.y, clampedX: clamp(f.x, WORLD_MIN, WORLD_MAX) };
}

export { GROUND_Y, MAX_HP, MAX_KI, damp, lerp };
