import {
  AIR_ACCEL,
  AIR_MAX_SPEED,
  CLASH_TIME,
  COST_DASH,
  COST_KI_BLAST,
  COST_SUPER,
  COST_ULTIMATE,
  DASH_CLASH_WINDOW,
  FLY_DOWN_ACCEL,
  FLY_DOWN_MAX,
  FLY_UP_ACCEL,
  FLY_UP_MAX,
  GRAVITY,
  GROUND_ACCEL,
  GROUND_DECEL,
  GROUND_MAX_SPEED,
  GROUND_Y,
  KI_CHARGE_RATE,
  KI_REGEN,
  LOGICAL_H,
  MATCH_TIME,
  MAX_FALL_SPEED,
  MAX_HP,
  MAX_KI,
  SKY_MIN_Y,
  ULT_CLASH_WINDOW,
  WORLD_MAX,
  WORLD_MIN,
  clamp,
  damp,
  easeOut,
  lerp,
  rand,
} from './constants';
import { InputManager } from './input';
import { AudioManager } from './audio';
import { FXManager } from './fx';
import { Fighter } from './fighter';
import { AIController, type AIDifficulty } from './ai';
import { COMBO_DURATIONS } from './poses';
import { lookFor } from './character';
import { drawBackground, drawForeground, drawGround, preloadBackground } from './background';
import {
  drawBanner,
  drawBeam,
  drawCollisionBurst,
  drawEnergyOrb,
  drawKiProjectile,
  drawSpiritProjectile,
  hexA,
} from './render';
import type { Beam, ClashState, FighterState, HudState, MatchResult, Projectile } from './types';

export type GamePhase = 'menu' | 'intro' | 'fight' | 'ko' | 'over';

export interface PadState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  block: boolean;
  charge: boolean;
  punch: boolean;
  dash: boolean;
  super: boolean;
  ultimate: boolean;
  blast: boolean;
}

export interface StartOptions {
  mode: 'ai' | 'pvp';
  difficulty?: AIDifficulty;
}

export interface Callout {
  text: string;
  color: string;
  life: number;
  maxLife: number;
  key: number;
}

interface DamageOptions {
  knockX: number;
  knockY?: number;
  launch?: boolean;
  hitstun?: number;
  hitstop?: number;
  shake?: number;
  heavy?: boolean;
  force?: boolean;
  blockFactor?: number;
  source?: string;
  hitX?: number;
  hitY?: number;
}

const PUNCH_REACH = [84, 90, 80, 78];
const PUNCH_DAMAGE = [5, 6.5, 7, 8.5];
const PUNCH_KNOCK = [80, 95, 120, 460];

function axis(left: boolean, right: boolean): number {
  return (right ? 1 : 0) - (left ? 1 : 0);
}

function moveToward(v: number, target: number, maxDelta: number): number {
  if (Math.abs(target - v) <= maxDelta) return target;
  return v + Math.sign(target - v) * maxDelta;
}

function circleRect(px: number, py: number, r: number, box: { x: number; y: number; w: number; h: number }): boolean {
  const nx = clamp(px, box.x, box.x + box.w);
  const ny = clamp(py, box.y, box.y + box.h);
  return (px - nx) * (px - nx) + (py - ny) * (py - ny) <= r * r;
}

export class Game {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly input: InputManager;
  readonly audio: AudioManager;
  readonly fx = new FXManager();
  ai: AIController | null = null;

  fighters: [Fighter, Fighter];
  viewW = 960;
  viewH = LOGICAL_H;
  dpr = 1;

  mode: 'ai' | 'pvp' = 'ai';
  difficulty: AIDifficulty = 'normal';
  aiIndex = -1;

  phase: GamePhase = 'menu';
  time = 0;
  realTime = 0;
  matchTime = MATCH_TIME;
  introTime = 0;
  koTimer = 0;
  winnerIdx = -1;
  timeUp = false;
  resultReason: 'ko' | 'time' | 'double-ko' = 'ko';

  cam = { x: 1600, y: 285, zoom: 1, lift: 0, shake: 0, shakeX: 0, shakeY: 0 };
  hitstop = 0;
  slowmoReal = 0;
  timeScale = 1;

  clash: ClashState | null = null;
  projectiles: Projectile[] = [];
  beams: Beam[] = [];

  callout: Callout | null = null;
  calloutKey = 0;
  cineDark = 0;
  letterbox = 0;

  result: MatchResult | null = null;
  onResult: ((r: MatchResult) => void) | null = null;

  private vfxAcc: [number, number] = [0, 0];
  private kaiDash = { dx: 1, dy: 0, travel: 0.2 };
  private denyAt: [number, number] = [-9, -9];

  constructor(canvas: HTMLCanvasElement, input: InputManager, audio: AudioManager) {
    this.canvas = canvas;
    this.input = input;
    this.audio = audio;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is not supported on this device.');
    this.ctx = ctx;
    this.fighters = [new Fighter('goku', 0), new Fighter('vegeta', 1)];
    this.enterMenu();
    void preloadBackground();
  }

  resize(cssW: number, cssH: number, dpr: number) {
    const w = Math.max(320, Math.round(cssW * dpr));
    const h = Math.max(200, Math.round(cssH * dpr));
    this.canvas.width = w;
    this.canvas.height = h;
    this.dpr = dpr;
    this.viewW = LOGICAL_H * (w / h);
    this.viewH = LOGICAL_H;
  }

  enterMenu() {
    this.phase = 'menu';
    this.ai = null;
    this.aiIndex = -1;
    this.clash = null;
    this.projectiles = [];
    this.beams = [];
    this.fx.clear();
    this.callout = null;
    this.result = null;
    this.hitstop = 0;
    this.slowmoReal = 0;
    this.timeScale = 1;
    this.cineDark = 0;
    this.letterbox = 0;
    this.fighters[0].reset(1260, 1, 60);
    this.fighters[1].reset(1820, -1, 60);
    this.cam.x = 1540;
    this.cam.y = 285;
    this.cam.zoom = 1;
    this.cam.lift = 0;
    this.cam.shake = 0;
  }

  startMatch(opts: StartOptions) {
    this.mode = opts.mode;
    this.difficulty = opts.difficulty ?? 'normal';
    this.aiIndex = this.mode === 'ai' ? 1 : -1;
    this.ai = this.mode === 'ai' ? new AIController(this.difficulty) : null;
    this.fighters[0].reset(1280, 1, 55);
    this.fighters[1].reset(1780, -1, 55);
    this.phase = 'intro';
    this.introTime = 0;
    this.matchTime = MATCH_TIME;
    this.koTimer = 0;
    this.winnerIdx = -1;
    this.timeUp = false;
    this.result = null;
    this.resultReason = 'ko';
    this.clash = null;
    this.projectiles = [];
    this.beams = [];
    this.fx.clear();
    this.callout = null;
    this.hitstop = 0;
    this.slowmoReal = 0;
    this.timeScale = 1;
    this.cineDark = 0;
    this.letterbox = 0;
    this.time = 0;
    this.vfxAcc = [0, 0];
    this.denyAt = [-9, -9];
    this.cam.x = 1530;
    this.cam.y = 285;
    this.cam.zoom = 1;
    this.cam.lift = 0;
    this.cam.shake = 0;
    this.cam.shakeX = 0;
    this.cam.shakeY = 0;
    this.input.releaseAll();
    this.audio.unlock();
    this.audio.startMusic();
  }

  private makePad(idx: number): PadState {
    if (idx === this.aiIndex && this.ai) {
      const c = this.ai.cmd;
      return {
        left: c.left,
        right: c.right,
        up: c.up,
        down: c.down,
        block: c.block,
        charge: c.charge,
        punch: c.punch,
        dash: c.dash,
        super: c.super,
        ultimate: c.ultimate,
        blast: c.blast,
      };
    }
    const i = this.input;
    return {
      left: i.held(idx, 'left'),
      right: i.held(idx, 'right'),
      up: i.held(idx, 'up'),
      down: i.held(idx, 'down'),
      block: i.held(idx, 'block'),
      charge: i.held(idx, 'charge'),
      punch: i.consume(idx, 'punch'),
      dash: i.consume(idx, 'dash'),
      super: i.consume(idx, 'super'),
      ultimate: i.consume(idx, 'ultimate'),
      blast: i.consume(idx, 'blast'),
    };
  }

  private neutral(f: Fighter): boolean {
    const s = f.state;
    return s === 'idle' || s === 'run' || s === 'jump' || s === 'fall' || s === 'fly';
  }

  private faceOpponent(f: Fighter) {
    const foe = this.fighters[1 - f.idx];
    f.dir = foe.x >= f.x ? 1 : -1;
  }

  private addShake(amount: number) {
    this.cam.shake = Math.min(34, Math.max(this.cam.shake, amount) + amount * 0.18);
  }

  private announce(text: string, color: string, life = 1.25) {
    this.calloutKey += 1;
    this.callout = { text, color, life, maxLife: life, key: this.calloutKey };
  }

  private deny(f: Fighter, msg: string) {
    if (this.time - this.denyAt[f.idx] < 0.45) return;
    this.denyAt[f.idx] = this.time;
    this.audio.denied();
    this.fx.text(f.x, f.y - 196, msg, '#ffe1a8', 17, 0.65);
  }

  private muzzle(f: Fighter): { x: number; y: number } {
    const a = f.handWorld(true);
    const b = f.handWorld(false);
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  private worldToScreen(x: number, y: number): { x: number; y: number } {
    return {
      x: (x - this.cam.x) * this.cam.zoom + this.viewW / 2 + this.cam.shakeX,
      y: (y - this.cam.y) * this.cam.zoom + LOGICAL_H / 2 + this.cam.shakeY,
    };
  }

  update(rawDt: number) {
    const realDt = clamp(rawDt, 0, 0.05);
    this.realTime += realDt;
    this.audio.updateMusic();
    if (this.callout) {
      this.callout.life -= realDt;
      if (this.callout.life <= 0) this.callout = null;
    }
    this.updateCinematic(realDt);

    if (this.phase === 'menu') {
      this.updateMenu(realDt);
      this.input.endFrame();
      return;
    }

    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - realDt);
      this.fx.update(realDt * 0.22);
      this.updateCamera(realDt);
      this.input.endFrame();
      return;
    }

    if (this.slowmoReal > 0) {
      this.slowmoReal -= realDt;
      if (this.slowmoReal <= 0) {
        this.slowmoReal = 0;
        this.timeScale = 1;
      }
    }
    const sim = realDt * this.timeScale;

    if (this.phase === 'intro') {
      this.introTime += realDt;
      this.time += sim;
      for (const f of this.fighters) {
        f.stateTime += sim;
        f.updatePose(sim);
      }
      if (this.introTime >= 1.7) {
        this.phase = 'fight';
        this.audio.whoosh(1.2);
        this.addShake(4);
      }
      this.fx.update(sim);
      this.updateCamera(realDt);
      this.input.endFrame();
      return;
    }

    if (this.phase === 'fight') {
      if (this.ai) this.ai.update(sim, this, this.aiIndex);
      if (this.clash) this.updateClash(sim);
      else this.updateFight(sim);
      this.fx.update(sim);
      this.updateCamera(realDt);
      this.input.endFrame();
      return;
    }

    if (this.phase === 'ko') {
      this.updateKO(sim, realDt);
      this.fx.update(sim);
      this.updateCamera(realDt);
      this.checkFinalize();
      this.input.endFrame();
      return;
    }

    this.time += sim;
    for (const f of this.fighters) f.updatePose(sim);
    this.fx.update(sim);
    this.updateCamera(realDt);
    this.input.endFrame();
  }

  private updateMenu(dt: number) {
    this.time += dt;
    for (const f of this.fighters) {
      f.stateTime += dt;
      f.updatePose(dt);
    }
    this.fx.update(dt);
    this.updateCamera(dt);
  }

  private cameraTarget(): { x: number; y: number; zoom: number; rate: number } {
    const [a, b] = this.fighters;
    const vw = this.viewW;
    if (this.phase === 'menu') {
      return { x: 1540 + Math.sin(this.realTime * 0.22) * 70, y: 285, zoom: 1.0, rate: 1.2 };
    }
    if (this.clash) {
      const c = this.clash;
      const z = c.kind === 'ultimate' ? clamp(vw / 1040, 0.76, 0.98) : clamp(vw / 860, 0.86, 1.06);
      return { x: c.centerX, y: c.centerY - 92, zoom: z, rate: 4.2 };
    }
    if (this.phase === 'ko' || this.phase === 'over') {
      const mid = (a.x + b.x) / 2;
      const sep = Math.abs(a.x - b.x);
      const z = clamp(vw / Math.max(760, sep + 360), 0.72, 1.14);
      const half = vw / (2 * z);
      return {
        x: clamp(mid, WORLD_MIN + half - 90, WORLD_MAX - half + 90),
        y: Math.min(GROUND_Y - 95, Math.min(a.y, b.y) - 70),
        zoom: z,
        rate: 3.2,
      };
    }
    for (const f of [a, b]) {
      const s = f.state;
      if (s === 'ultSpiritGather' || s === 'ultSpiritForm') {
        return { x: f.x + f.dir * 18, y: f.y - 108, zoom: 1.28, rate: 4.6 };
      }
      if (s === 'ultFinalStance' || s === 'ultFinalGather') {
        return { x: f.x + f.dir * 22, y: f.y - 108, zoom: 1.24, rate: 4.6 };
      }
      if (s === 'ultFinalFire') {
        const z = clamp(vw / 1100, 0.82, 1.0);
        const half = vw / (2 * z);
        return {
          x: clamp(f.x + f.dir * 330, WORLD_MIN + half - 90, WORLD_MAX - half + 90),
          y: f.y - 100,
          zoom: z,
          rate: 4.0,
        };
      }
      if (s === 'superKaiokenCharge' || s === 'superKaiokenDash' || s === 'superKaiokenStrike') {
        const mid = (a.x + b.x) / 2;
        const sep = Math.abs(a.x - b.x);
        const z = clamp(vw / Math.max(700, sep + 430), 0.82, 1.12);
        const half = vw / (2 * z);
        return {
          x: clamp(mid, WORLD_MIN + half - 90, WORLD_MAX - half + 90),
          y: Math.min(a.y, b.y) - 100,
          zoom: z,
          rate: 4.8,
        };
      }
      if (s === 'superGalickCharge') {
        const mid = (a.x + b.x) / 2;
        const sep = Math.abs(a.x - b.x);
        const z = clamp(vw / Math.max(740, sep + 390), 0.84, 1.06);
        const half = vw / (2 * z);
        return {
          x: clamp(mid, WORLD_MIN + half - 60, WORLD_MAX - half + 60),
          y: Math.min(a.y, b.y) - 102,
          zoom: z,
          rate: 4.6,
        };
      }
      if (s === 'superGalickFire') {
        const z = clamp(vw / 1080, 0.82, 1.0);
        const half = vw / (2 * z);
        return {
          x: clamp(f.x + f.dir * 300, WORLD_MIN + half - 90, WORLD_MAX - half + 90),
          y: f.y - 100,
          zoom: z,
          rate: 4.2,
        };
      }
    }
    const mid = (a.x + b.x) / 2;
    const sep = Math.abs(a.x - b.x);
    const z = clamp(vw / Math.max(860, sep + 430), 0.72, 1.08);
    const half = vw / (2 * z);
    const minY = Math.min(a.y, b.y);
    const lift = clamp((335 - minY) * 0.8, 0, 150);
    return {
      x: clamp(mid, WORLD_MIN + half - 90, WORLD_MAX - half + 90),
      y: 285 - lift,
      zoom: z,
      rate: 4.6,
    };
  }

  private updateCamera(dt: number) {
    const t = this.cameraTarget();
    const k = 1 - Math.exp(-t.rate * dt);
    this.cam.x += (t.x - this.cam.x) * k;
    this.cam.y += (t.y - this.cam.y) * k;
    this.cam.zoom += (t.zoom - this.cam.zoom) * (1 - Math.exp(-t.rate * 0.65 * dt));
    this.cam.lift = clamp(285 - this.cam.y, 0, 160);
    this.cam.shake = damp(this.cam.shake, 0, 6.5, dt);
    if (this.cam.shake < 0.05) this.cam.shake = 0;
    this.cam.shakeX = Math.sin(this.realTime * 91) * this.cam.shake;
    this.cam.shakeY = Math.cos(this.realTime * 73) * this.cam.shake * 0.72;
  }

  private updateCinematic(dt: number) {
    let target = 0;
    if (this.clash) {
      target = this.clash.kind === 'ultimate' ? 0.72 : 0.48;
    } else if (this.phase === 'ko') {
      target = 0.38;
    } else if (this.phase === 'over') {
      target = 0.16;
    } else if (this.phase === 'fight' || this.phase === 'intro') {
      for (const f of this.fighters) {
        const s = f.state;
        if (s === 'ultSpiritGather' || s === 'ultSpiritForm' || s === 'ultSpiritLaunch' || s === 'ultFinalStance' || s === 'ultFinalGather') {
          target = Math.max(target, 0.6);
        } else if (s === 'ultFinalFire') {
          target = Math.max(target, 0.42);
        } else if (s === 'superKaiokenCharge' || s === 'superKaiokenDash' || s === 'superKaiokenStrike') {
          target = Math.max(target, 0.28);
        } else if (s === 'superGalickCharge' || s === 'superGalickFire') {
          target = Math.max(target, 0.22);
        }
      }
    }
    this.cineDark = damp(this.cineDark, target, 5.5, dt);
    this.letterbox = damp(this.letterbox, target > 0.2 ? 1 : 0, 5, dt);
  }

  private cinematicFocus(): { x: number; y: number } {
    if (this.clash) return { x: this.clash.centerX, y: this.clash.centerY - 95 };
    const [a, b] = this.fighters;
    for (const f of [a, b]) {
      const s = f.state;
      if (s.startsWith('ult') || s.startsWith('super')) {
        return { x: f.x + f.dir * 30, y: f.y - 105 };
      }
    }
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 95 };
  }

  private updateFight(dt: number) {
    this.time += dt;
    this.matchTime -= dt;
    if (this.matchTime <= 0) {
      this.matchTime = 0;
      this.beginTimeUp();
      return;
    }
    const p0 = this.makePad(0);
    const p1 = this.makePad(1);
    this.updateFighter(this.fighters[0], p0, dt);
    this.updateFighter(this.fighters[1], p1, dt);
    this.updateProjectiles(dt);
    this.updateBeams(dt);
    this.separateFighters(dt);
    this.checkClashTriggers();
    this.checkKO();
  }

  private updateFighter(f: Fighter, pad: PadState, dt: number) {
    const foe = this.fighters[1 - f.idx];
    const s = f.state;
    f.stateTime += dt;
    f.dashCooldown = Math.max(0, f.dashCooldown - dt);
    f.invuln = Math.max(0, f.invuln - dt);
    f.hitFlash = Math.max(0, f.hitFlash - dt * 6);
    f.guardFlash = Math.max(0, f.guardFlash - dt * 3.2);
    if (f.comboTimer > 0) {
      f.comboTimer -= dt;
      if (f.comboTimer <= 0) {
        f.comboTimer = 0;
        f.comboCount = 0;
      }
    }
    if (f.chainTimer > 0) {
      f.chainTimer -= dt;
      if (f.chainTimer <= 0) {
        f.chainTimer = 0;
        if (f.state !== 'punch') f.attackIndex = 0;
      }
    }
    f.chargingKi = false;
    f.blocking = false;
    this.vfxAcc[f.idx] = Math.max(0, this.vfxAcc[f.idx] - dt);

    switch (s) {
      case 'idle':
      case 'run':
      case 'jump':
      case 'fall':
      case 'fly':
        this.updateNeutral(f, pad, dt, foe);
        break;
      case 'land':
        f.y = GROUND_Y;
        f.vx = moveToward(f.vx, 0, GROUND_DECEL * 0.7 * dt);
        f.x += f.vx * dt;
        if (f.stateTime >= 0.16) f.setState(pad.block ? 'block' : 'idle');
        break;
      case 'block':
        f.blocking = true;
        if (f.onGround) {
          f.y = GROUND_Y;
          f.vx = moveToward(f.vx, 0, GROUND_DECEL * 0.8 * dt);
          f.x += f.vx * dt;
        } else {
          f.vx = damp(f.vx, 0, 2, dt);
          f.vy += GRAVITY * 0.8 * dt;
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (f.y >= GROUND_Y && f.vy >= 0) {
            f.y = GROUND_Y;
            f.onGround = true;
            f.vy = 0;
            f.dir = foe.x >= f.x ? 1 : -1;
            this.fx.dust(f.x, GROUND_Y, f.dir, 5, 0.7);
            this.audio.land();
          }
        }
        if (!pad.block) {
          f.setState(f.onGround ? 'idle' : 'fall');
          if (f.onGround) this.faceOpponent(f);
        }
        break;
      case 'charge':
        f.chargingKi = true;
        f.y = GROUND_Y;
        f.onGround = true;
        f.ki = Math.min(MAX_KI, f.ki + KI_CHARGE_RATE * dt);
        f.vx = damp(f.vx, 0, 16, dt);
        f.x += f.vx * dt;
        this.audio.chargeTick(f.ki / 100);
        if (this.vfxAcc[f.idx] <= 0) {
          this.vfxAcc[f.idx] = 0.045;
          this.fx.auraMote(f.x, f.y - 95, f.look.blast, f.look.blastCore, 1.1, 34);
        }
        if (!pad.charge || f.ki >= MAX_KI - 0.01) f.setState('idle');
        break;
      case 'dash':
        this.updateDash(f, pad, dt);
        break;
      case 'punch':
        this.updatePunch(f, pad, dt, foe);
        break;
      case 'kiBlast':
        if (f.onGround) {
          f.y = GROUND_Y;
          f.vx = moveToward(f.vx, 0, GROUND_DECEL * 0.8 * dt);
          f.x += f.vx * dt;
        } else {
          f.vx = damp(f.vx, 0, 0.8, dt);
          f.vy = Math.min(MAX_FALL_SPEED, f.vy + GRAVITY * 0.85 * dt);
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (f.y >= GROUND_Y && f.vy >= 0) {
            f.y = GROUND_Y;
            f.onGround = true;
            f.vy = 0;
            f.vx *= 0.5;
          }
        }
        if (f.stateTime >= 0.07 && !f.fired) {
          f.fired = true;
          this.spawnKiProjectile(f, foe);
        }
        if (f.stateTime >= 0.3) {
          f.setState(f.onGround ? 'idle' : 'fall');
          if (f.onGround) this.faceOpponent(f);
        }
        break;
      case 'hurt':
        if (f.onGround) {
          f.y = GROUND_Y;
          f.vx = damp(f.vx, 0, 4.5, dt);
          f.x += f.vx * dt;
        } else {
          f.vx = damp(f.vx, 0, 0.6, dt);
          f.vy = Math.min(MAX_FALL_SPEED, f.vy + GRAVITY * dt);
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (f.y >= GROUND_Y && f.vy >= 0) {
            f.y = GROUND_Y;
            f.onGround = true;
            f.vy = 0;
            f.vx *= 0.5;
            this.fx.dust(f.x, GROUND_Y, f.dir, 6, 0.8);
            this.audio.land();
          }
        }
        if (f.stateTime >= f.hurtDuration) {
          f.setState(f.onGround ? 'idle' : 'fall');
          if (f.onGround) this.faceOpponent(f);
        }
        break;
      case 'launched':
      case 'down':
      case 'recover':
        this.updateLaunchPhysics(f, dt, this.phase === 'ko');
        break;
      case 'superKaiokenCharge':
      case 'superKaiokenDash':
      case 'superKaiokenStrike':
      case 'superKaiokenRecover':
        this.updateKaioken(f, foe, dt);
        break;
      case 'superGalickCharge':
      case 'superGalickFire':
      case 'superGalickRecover':
        this.updateGalick(f, foe, dt);
        break;
      case 'ultSpiritGather':
      case 'ultSpiritForm':
      case 'ultSpiritLaunch':
      case 'ultSpiritRecover':
        this.updateSpiritBomb(f, foe, dt);
        break;
      case 'ultFinalStance':
      case 'ultFinalGather':
      case 'ultFinalFire':
      case 'ultFinalRecover':
        this.updateFinalFlash(f, foe, dt);
        break;
      case 'clash':
        f.vx = 0;
        f.vy = 0;
        break;
      default:
        break;
    }

    if (f.onGround) f.y = GROUND_Y;
    f.x = clamp(f.x, WORLD_MIN, WORLD_MAX);
    if (f.y < SKY_MIN_Y) {
      f.y = SKY_MIN_Y;
      if (f.vy < 0) f.vy = 0;
    }
    if (f.state !== 'charge' && f.state !== 'block') {
      f.ki = Math.min(MAX_KI, f.ki + KI_REGEN * dt);
    }
    f.updatePose(dt);
  }

  private updateNeutral(f: Fighter, pad: PadState, dt: number, foe: Fighter) {
    if (pad.block) {
      f.setState('block');
      return;
    }
    if (pad.charge && f.onGround && f.ki < MAX_KI - 0.01) {
      f.setState('charge');
      f.vx = 0;
      return;
    }
    if (pad.ultimate && this.tryStartUltimate(f)) return;
    if (pad.super && this.tryStartSuper(f)) return;
    if (pad.dash && this.tryStartDash(f, pad)) return;
    if (pad.blast && this.tryStartKiBlast(f)) return;
    if (pad.punch) {
      this.startPunch(f);
      return;
    }

    const h = axis(pad.left, pad.right);
    if (f.onGround) {
      if (pad.up && !pad.down) {
        f.onGround = false;
        f.y = GROUND_Y - 2;
        f.vy = -390;
        f.x += h * 40 * dt;
        f.vx = h !== 0 ? h * GROUND_MAX_SPEED * 0.85 : f.vx * 0.35;
        f.dir = h !== 0 ? (h > 0 ? 1 : -1) : foe.x >= f.x ? 1 : -1;
        f.flyKind = 'up';
        f.setState('jump');
        this.audio.jump();
        this.fx.dust(f.x, GROUND_Y, h !== 0 ? -h : -f.dir, 7, 0.75);
        return;
      }
      if (h !== 0) {
        f.dir = h > 0 ? 1 : -1;
        f.vx = moveToward(f.vx, h * GROUND_MAX_SPEED, GROUND_ACCEL * dt);
        if (f.state !== 'run') {
          f.state = 'run';
          f.stateTime = 0;
        }
      } else {
        f.vx = moveToward(f.vx, 0, GROUND_DECEL * dt);
        if (Math.abs(f.vx) < 12) {
          f.vx = 0;
          if (f.state !== 'idle') {
            f.state = 'idle';
            f.stateTime = 0;
          }
          this.faceOpponent(f);
        } else if (f.state !== 'run') {
          f.state = 'run';
          f.stateTime = 0;
        }
      }
      f.y = GROUND_Y;
      f.x += f.vx * dt;
      return;
    }

    if (h !== 0) {
      f.vx = moveToward(f.vx, h * AIR_MAX_SPEED, AIR_ACCEL * dt);
      f.dir = h > 0 ? 1 : -1;
    } else {
      f.vx = damp(f.vx, 0, 0.75, dt);
    }
    const up = pad.up && !pad.down;
    const down = pad.down && !pad.up;
    if (up) {
      f.vy -= FLY_UP_ACCEL * dt;
      if (f.vy < -FLY_UP_MAX) f.vy = -FLY_UP_MAX;
      f.flyKind = 'up';
    } else if (down) {
      f.vy += FLY_DOWN_ACCEL * dt;
      if (f.vy > FLY_DOWN_MAX) f.vy = FLY_DOWN_MAX;
      f.flyKind = 'down';
    } else {
      f.vy += GRAVITY * dt;
      if (f.vy > MAX_FALL_SPEED) f.vy = MAX_FALL_SPEED;
      f.flyKind = Math.abs(f.vx) > 45 ? 'forward' : 'hover';
    }
    f.x += f.vx * dt;
    f.y += f.vy * dt;

    if (up || down) {
      if (!(f.state === 'jump' && f.stateTime < 0.14)) {
        if (f.state !== 'fly') {
          f.state = 'fly';
          f.stateTime = 0;
        }
      }
    } else if (f.state !== 'fall' && !(f.state === 'jump' && f.stateTime < 0.12)) {
      f.state = 'fall';
      f.stateTime = 0;
    }

    if (f.y >= GROUND_Y && f.vy >= 0) {
      const impact = f.vy;
      f.y = GROUND_Y;
      f.onGround = true;
      f.vy = 0;
      f.vx = clamp(f.vx * 0.75, -GROUND_MAX_SPEED, GROUND_MAX_SPEED);
      f.dir = foe.x >= f.x ? 1 : -1;
      f.airDashesLeft = 1;
      f.setState('land');
      this.audio.land();
      this.fx.dust(f.x, GROUND_Y, f.dir, Math.min(12, 4 + Math.floor(impact / 90)), 0.65 + impact / 800);
      if (impact > 380) this.addShake(2.4);
    }
    if (f.y < SKY_MIN_Y) {
      f.y = SKY_MIN_Y;
      if (f.vy < 0) f.vy = 0;
    }
  }

  private tryStartUltimate(f: Fighter): boolean {
    if (!this.neutral(f)) return false;
    if (f.ki < COST_ULTIMATE - 0.01) {
      this.deny(f, 'NEED FULL KI');
      return false;
    }
    f.ki = 0;
    this.faceOpponent(f);
    f.vx = 0;
    f.vy = 0;
    f.superArmor = true;
    f.lastUltTime = this.time;
    f.comboQueued = false;
    f.chainTimer = 0;
    f.chargingKi = false;
    if (f.id === 'goku') {
      f.setState('ultSpiritGather');
      this.announce('SPIRIT BOMB', '#8fe4ff');
      this.audio.chargeBurst('blue');
      this.fx.text(f.x, f.y - 208, 'SPIRIT BOMB', '#b4ecff', 25, 1.15);
      this.fx.ring(f.x, f.y - 95, 120, '#8fdcff', 0.45, 5);
      this.fx.screenFlash('rgba(120,210,255,0.32)', 0.5, 0.3);
    } else {
      f.setState('ultFinalStance');
      this.announce('FINAL FLASH', '#ffe36a');
      this.audio.chargeBurst('gold');
      this.fx.text(f.x, f.y - 208, 'FINAL FLASH', '#fff0a0', 25, 1.15);
      this.fx.ring(f.x, f.y - 95, 120, '#ffe36a', 0.45, 5);
      this.fx.screenFlash('rgba(255,220,110,0.32)', 0.5, 0.3);
    }
    this.addShake(5);
    return true;
  }

  private tryStartSuper(f: Fighter): boolean {
    if (!this.neutral(f)) return false;
    if (f.ki < COST_SUPER - 0.01) {
      this.deny(f, 'NEED 35 KI');
      return false;
    }
    f.ki -= COST_SUPER;
    this.faceOpponent(f);
    f.vx = 0;
    f.vy = 0;
    f.superArmor = true;
    f.comboQueued = false;
    f.chainTimer = 0;
    f.chargingKi = false;
    if (f.id === 'goku') {
      f.setState('superKaiokenCharge');
      this.announce('KAIOKEN', '#ff8a6a');
      this.audio.kaioken();
      this.fx.text(f.x, f.y - 208, 'KAIOKEN!', '#ff9a78', 27, 1.1);
      this.fx.ring(f.x, f.y - 95, 110, '#ff5a3a', 0.4, 5);
      this.fx.screenFlash('rgba(255,70,40,0.34)', 0.55, 0.3);
      this.addShake(6);
    } else {
      f.setState('superGalickCharge');
      this.announce('GALICK GUN', '#d09aff');
      this.audio.chargeBurst('purple');
      this.fx.text(f.x, f.y - 208, 'GALICK GUN', '#e0b8ff', 26, 1.1);
      this.fx.ring(f.x, f.y - 95, 110, '#b25cff', 0.4, 5);
      this.fx.screenFlash('rgba(160,80,255,0.32)', 0.55, 0.3);
      this.addShake(4);
    }
    return true;
  }

  private tryStartDash(f: Fighter, pad: PadState): boolean {
    if (!this.neutral(f) || f.dashCooldown > 0.02) return false;
    if (f.ki < COST_DASH - 0.01) {
      this.deny(f, 'NEED KI');
      return false;
    }
    let dx = axis(pad.left, pad.right);
    let dy = axis(pad.up, pad.down);
    if (f.onGround && dx === 0 && dy > 0) {
      dx = f.dir;
      dy = 0;
    }
    if (dx === 0 && dy === 0) dx = f.dir;
    const len = Math.hypot(dx, dy) || 1;
    const ndx = dx / len;
    const ndy = dy / len;
    const groundDash = f.onGround && ndy >= -0.01;
    f.ki -= COST_DASH;
    f.dashCooldown = 0.8;
    f.lastDashTime = this.time;
    f.dashDirX = ndx;
    f.dashDirY = groundDash ? 0 : ndy;
    if (Math.abs(ndx) > 0.1) f.dir = ndx > 0 ? 1 : -1;
    if (groundDash) {
      f.onGround = true;
      f.y = GROUND_Y;
      f.vy = 0;
    } else {
      f.onGround = false;
      f.y -= 1;
    }
    f.setState('dash');
    f.chargingKi = false;
    f.comboQueued = false;
    f.chainTimer = 0;
    this.audio.dash();
    this.addShake(2.2);
    if (groundDash) {
      this.fx.dust(f.x - f.dir * 18, GROUND_Y, -f.dir, 10, 1.15);
    } else {
      this.fx.ring(f.x, f.y - 90, 50, f.look.aura2, 0.22, 3);
    }
    const sc = this.worldToScreen(f.x, f.y - 95);
    this.fx.radialSpeedLines(sc.x, sc.y, this.viewW, LOGICAL_H, 10, f.look.aura2, 0.35);
    return true;
  }

  private tryStartKiBlast(f: Fighter): boolean {
    if (!this.neutral(f)) return false;
    if (f.ki < COST_KI_BLAST - 0.01) {
      this.deny(f, 'NEED KI');
      return false;
    }
    f.ki -= COST_KI_BLAST;
    this.faceOpponent(f);
    f.setState('kiBlast');
    f.chargingKi = false;
    f.comboQueued = false;
    f.chainTimer = 0;
    if (f.onGround) f.vx *= 0.25;
    this.audio.whoosh(0.35);
    return true;
  }

  private startPunch(f: Fighter) {
    this.faceOpponent(f);
    const idx = f.chainTimer > 0 ? (f.attackIndex + 1) % 4 : 0;
    f.attackIndex = idx;
    f.attackDuration = COMBO_DURATIONS[idx];
    f.attackHitDone = false;
    f.lastHitBlocked = false;
    f.comboQueued = false;
    f.chainTimer = 0;
    f.chargingKi = false;
    f.setState('punch');
    if (f.onGround) f.vx = f.dir * (idx === 1 || idx === 3 ? 105 : 72);
    this.audio.whoosh(idx === 3 ? 0.85 : 0.5);
  }

  private updateDash(f: Fighter, pad: PadState, dt: number) {
    const DASH_DUR = 0.26;
    const p = clamp(f.stateTime / DASH_DUR, 0, 1);
    const speed = lerp(1180, 330, easeOut(p));
    if (f.onGround) {
      f.y = GROUND_Y;
      f.vx = f.dashDirX * speed;
      f.vy = 0;
      f.x += f.vx * dt;
    } else {
      f.vx = f.dashDirX * speed;
      f.vy = f.dashDirY * speed;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.y >= GROUND_Y && f.vy >= 0) {
        f.y = GROUND_Y;
        f.onGround = true;
        f.vy = 0;
      }
    }
    if (this.vfxAcc[f.idx] <= 0) {
      this.vfxAcc[f.idx] = 0.03;
      this.fx.addAfterimage(f, f.look.aura, 0.22, 0.55);
      if (!f.onGround) this.fx.sparkTrail(f.x - f.dashDirX * 20, f.y - 95, f.look.aura2, 2);
      else this.fx.dust(f.x - f.dir * 20, GROUND_Y, -f.dir, 1, 0.5);
    }
    if (f.stateTime >= DASH_DUR) {
      if (f.onGround) {
        f.setState(pad.left || pad.right ? 'run' : 'idle');
      } else {
        f.setState(pad.up ? 'fly' : 'fall');
        f.vx = f.dashDirX * 320;
        f.vy = f.dashDirY * 320;
      }
    }
  }

  private updatePunch(f: Fighter, pad: PadState, dt: number, foe: Fighter) {
    if (f.onGround) {
      f.y = GROUND_Y;
      f.vx = moveToward(f.vx, 0, GROUND_DECEL * 0.8 * dt);
      f.x += f.vx * dt;
    } else {
      f.vx = damp(f.vx, 0, 1.2, dt);
      f.vy = Math.min(MAX_FALL_SPEED, f.vy + GRAVITY * dt);
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.y >= GROUND_Y && f.vy >= 0) {
        f.y = GROUND_Y;
        f.onGround = true;
        f.vy = 0;
        f.vx *= 0.5;
        this.fx.dust(f.x, GROUND_Y, f.dir, 6, 0.8);
        this.audio.land();
      }
    }
    const dur = f.attackDuration;
    if (pad.punch) f.comboQueued = true;
    if (!f.attackHitDone && f.stateTime >= dur * 0.26 && f.stateTime <= dur * 0.62) {
      if (this.tryPunchHit(f, foe, f.attackIndex)) f.attackHitDone = true;
    }
    if (f.stateTime >= dur) {
      f.chainTimer = 0.3;
      if (f.comboQueued) {
        f.comboQueued = false;
        f.attackIndex = (f.attackIndex + 1) % 4;
        f.attackDuration = COMBO_DURATIONS[f.attackIndex];
        f.attackHitDone = false;
        f.chainTimer = 0;
        f.stateTime = 0;
        if (!f.lastHitBlocked) {
          const gap = (foe.x - f.x) * f.dir;
          if (gap > 0 && gap < 190) f.x += f.dir * Math.max(0, Math.min(26, gap - 42));
          if (f.onGround) f.vx = f.dir * (f.attackIndex === 1 || f.attackIndex === 3 ? 105 : 72);
        } else if (f.onGround) {
          f.vx = -f.dir * 95;
        }
        this.audio.whoosh(f.attackIndex === 3 ? 0.85 : 0.5);
      } else {
        f.setState(f.onGround ? 'idle' : 'fall');
        if (f.onGround) this.faceOpponent(f);
      }
    }
  }

  private tryPunchHit(f: Fighter, foe: Fighter, idx: number): boolean {
    const forward = (foe.x - f.x) * f.dir;
    const reach = PUNCH_REACH[idx];
    const dy = Math.abs(foe.y - 90 - (f.y - 102));
    if (forward < -18 || forward > reach || dy > 118) return false;
    const heavy = idx === 3;
    const hand = f.handWorld(true);
    return this.applyDamage(f.idx, 1 - f.idx, PUNCH_DAMAGE[idx], {
      blockFactor: idx === 3 ? 0.2 : 0.05,
      knockX: f.dir * PUNCH_KNOCK[idx],
      knockY: heavy ? -360 : 0,
      launch: heavy,
      hitstun: 0.2 + idx * 0.025,
      hitstop: heavy ? 0.085 : 0.04 + idx * 0.008,
      shake: heavy ? 12 : 4 + idx * 1.5,
      heavy,
      source: 'punch',
      hitX: hand.x,
      hitY: hand.y,
    });
  }

  private updateLaunchPhysics(f: Fighter, dt: number, koMode: boolean) {
    if (f.state === 'down') {
      f.y = GROUND_Y;
      f.onGround = true;
      f.vy = 0;
      f.vx = damp(f.vx, 0, 7, dt);
      f.x = clamp(f.x + f.vx * dt, WORLD_MIN, WORLD_MAX);
      if (f.stateTime >= 0.42) {
        if (f.hp <= 0) f.setState('defeat');
        else f.setState('recover');
      }
      return;
    }
    if (f.state === 'recover') {
      f.y = GROUND_Y;
      f.onGround = true;
      f.vx = damp(f.vx, 0, 8, dt);
      f.x = clamp(f.x + f.vx * dt, WORLD_MIN, WORLD_MAX);
      if (f.stateTime >= 0.36) {
        f.setState('idle');
        this.faceOpponent(f);
      }
      return;
    }
    f.vy = Math.min(MAX_FALL_SPEED, f.vy + GRAVITY * 1.05 * dt);
    f.vx = damp(f.vx, 0, 0.35, dt);
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.x < WORLD_MIN) {
      f.x = WORLD_MIN;
      f.vx = Math.abs(f.vx) * 0.4;
    } else if (f.x > WORLD_MAX) {
      f.x = WORLD_MAX;
      f.vx = -Math.abs(f.vx) * 0.4;
    }
    if (f.y >= GROUND_Y && f.vy > 0) {
      f.y = GROUND_Y;
      if (f.downCount < 1 && f.vy > 360) {
        f.downCount += 1;
        f.vy = -f.vy * 0.34;
        f.vx *= 0.64;
        f.onGround = false;
        this.fx.dust(f.x, GROUND_Y, Math.sign(f.vx) || 1, 8, 1.0);
        this.audio.land();
        this.addShake(4);
      } else {
        f.vy = 0;
        f.vx *= 0.55;
        f.onGround = true;
        f.setState('down');
        this.fx.dust(f.x, GROUND_Y, Math.sign(f.vx) || 1, 10, 1.0);
        this.fx.debris(f.x, GROUND_Y, -(Math.sign(f.vx) || 1), 4, 0.8);
        this.audio.land();
        this.addShake(5);
      }
    }
    if (koMode && f.y < SKY_MIN_Y) {
      f.y = SKY_MIN_Y;
      if (f.vy < 0) f.vy = 0;
    }
  }

  private spawnKiProjectile(f: Fighter, foe: Fighter) {
    const h = f.handWorld(true);
    const x = h.x + f.dir * 14;
    const y = h.y;
    const speed = 740;
    const t = Math.max(0.15, Math.abs(foe.x - x) / speed);
    const ty = clamp(foe.y - 96, SKY_MIN_Y, GROUND_Y - 30);
    let vy = clamp((ty - y) / t, -220, 220);
    if ((foe.x - x) * f.dir < 0) vy = 0;
    this.projectiles.push({
      kind: 'ki',
      owner: f.idx,
      x,
      y,
      vx: f.dir * speed,
      vy,
      radius: 11,
      life: 1.9,
      maxLife: 1.9,
      damage: 7.5,
      age: 0,
      hit: false,
      color: f.look.blast,
      targetY: ty,
    });
    this.fx.flashAt(x, y, 34, f.look.blastCore, 0.14);
    this.fx.sparkTrail(x, y, f.look.blast, 4);
    this.audio.kiBlast();
  }

  private updateKaioken(f: Fighter, foe: Fighter, dt: number) {
    switch (f.state) {
      case 'superKaiokenCharge':
        f.vx = 0;
        f.vy = 0;
        if (this.vfxAcc[f.idx] <= 0) {
          this.vfxAcc[f.idx] = 0.03;
          this.fx.auraMote(f.x, f.y - 95, '#ff1f1f', '#ff6a30', 1.5, 42);
        }
        if (f.stateTime >= 0.42) {
          f.dir = foe.x >= f.x ? 1 : -1;
          const tx = foe.x - f.dir * 108;
          const ty = foe.y;
          const dx = tx - f.x;
          const dy = ty - f.y;
          const d = Math.hypot(dx, dy) || 1;
          this.kaiDash.dx = dx / d;
          this.kaiDash.dy = dy / d;
          this.kaiDash.travel = clamp(d / 1700, 0.05, 0.3);
          f.setState('superKaiokenDash');
          this.audio.dash();
          this.addShake(6);
          const sc = this.worldToScreen(f.x, f.y - 95);
          this.fx.radialSpeedLines(sc.x, sc.y, this.viewW, LOGICAL_H, 16, '#ffcf9a', 0.5);
        }
        break;
      case 'superKaiokenDash': {
        const speed = 1700;
        f.x += this.kaiDash.dx * speed * dt;
        f.y += this.kaiDash.dy * speed * dt;
        f.x = clamp(f.x, WORLD_MIN, WORLD_MAX);
        if (f.y > GROUND_Y) f.y = GROUND_Y;
        if (f.y < SKY_MIN_Y) f.y = SKY_MIN_Y;
        if (Math.abs(this.kaiDash.dx) > 0.01) f.dir = this.kaiDash.dx > 0 ? 1 : -1;
        if (this.vfxAcc[f.idx] <= 0) {
          this.vfxAcc[f.idx] = 0.028;
          this.fx.addAfterimage(f, '#ff4a3a', 0.24, 0.62);
          this.fx.sparkTrail(f.x - this.kaiDash.dx * 20, f.y - 95, '#ffb347', 2);
        }
        const targetX = foe.x - f.dir * 108;
        const reached = Math.abs(f.x - targetX) < 20 && Math.abs(f.y - foe.y) < 24 && f.stateTime > 0.04;
        if (f.stateTime >= this.kaiDash.travel || reached) {
          f.dir = foe.x >= f.x ? 1 : -1;
          f.onGround = f.y >= GROUND_Y - 0.5;
          f.setState('superKaiokenStrike');
          this.audio.whoosh(1.2);
          this.addShake(6);
          const sc = this.worldToScreen(f.x + f.dir * 80, f.y - 105);
          this.fx.radialSpeedLines(sc.x, sc.y, this.viewW, LOGICAL_H, 18, '#ffd9a0', 0.5);
        }
        break;
      }
      case 'superKaiokenStrike': {
        f.x = clamp(f.x + f.dir * 140 * dt, WORLD_MIN, WORLD_MAX);
        if (!f.hitDone && f.stateTime >= 0.035) {
          f.hitDone = true;
          const forward = (foe.x - f.x) * f.dir;
          const vert = Math.abs(foe.y - 92 - (f.y - 102));
          if (forward > -45 && forward < 195 && vert < 145) {
            this.fx.explosion(foe.x - f.dir * 10, foe.y - 105, 72, '#ff6a3a', '#fff0c0', 28);
            this.applyDamage(f.idx, 1 - f.idx, 23, {
              knockX: f.dir * 820,
              knockY: -430,
              launch: true,
              hitstop: 0.11,
              shake: 22,
              heavy: true,
              source: 'kaioken',
              hitX: foe.x - f.dir * 10,
              hitY: foe.y - 105,
            });
            this.fx.text(f.x, f.y - 212, 'KAIOKEN!', '#ff9a70', 30, 0.9);
          } else {
            this.fx.text(f.x, f.y - 195, 'MISS', '#e6e6e6', 20, 0.6);
          }
        }
        if (f.stateTime >= 0.42) f.setState('superKaiokenRecover');
        break;
      }
      case 'superKaiokenRecover':
        f.vx = damp(f.vx, 0, 10, dt);
        if (f.onGround) {
          f.x = clamp(f.x + f.vx * dt, WORLD_MIN, WORLD_MAX);
        } else {
          f.vy = Math.min(MAX_FALL_SPEED, f.vy + GRAVITY * dt);
          f.y += f.vy * dt;
          if (f.y >= GROUND_Y) {
            f.y = GROUND_Y;
            f.onGround = true;
            f.vy = 0;
            this.fx.dust(f.x, GROUND_Y, f.dir, 6, 0.8);
            this.audio.land();
          }
        }
        if (f.stateTime >= 0.3) {
          f.superArmor = false;
          f.setState(f.onGround ? 'idle' : 'fall');
          if (f.onGround) this.faceOpponent(f);
        }
        break;
      default:
        break;
    }
  }

  private updateGalick(f: Fighter, foe: Fighter, dt: number) {
    switch (f.state) {
      case 'superGalickCharge':
        f.vx = 0;
        f.vy = 0;
        if (this.vfxAcc[f.idx] <= 0) {
          this.vfxAcc[f.idx] = 0.035;
          const m = this.muzzle(f);
          this.fx.auraMote(m.x, m.y, '#7a2cff', '#cf99ff', 1.25, 36);
        }
        if (f.stateTime >= 0.62) {
          f.setState('superGalickFire');
          this.beams.push({ kind: 'galick', owner: f.idx, age: 0, duration: 0.62, hitDone: false, hitCooldown: 0, color: '#b25cff' });
          this.audio.beamStart('galick');
          this.addShake(14);
          const m = this.muzzle(f);
          this.fx.ring(m.x, m.y, 95, '#d8a4ff', 0.3, 5);
          this.fx.screenFlash('rgba(170,90,255,0.35)', 0.5, 0.25);
        }
        break;
      case 'superGalickFire':
        f.vx = 0;
        f.vy = 0;
        f.x = clamp(f.x - f.dir * 26 * dt, WORLD_MIN, WORLD_MAX);
        if (this.vfxAcc[f.idx] <= 0) {
          this.vfxAcc[f.idx] = 0.04;
          const m = this.muzzle(f);
          this.fx.sparkTrail(m.x + f.dir * 30, m.y, '#d8a4ff', 2);
        }
        if (f.stateTime >= 0.62) f.setState('superGalickRecover');
        break;
      case 'superGalickRecover':
        f.vx = damp(f.vx, 0, 10, dt);
        if (f.onGround) {
          f.x = clamp(f.x + f.vx * dt, WORLD_MIN, WORLD_MAX);
        } else {
          f.vy = Math.min(MAX_FALL_SPEED, f.vy + GRAVITY * dt);
          f.y += f.vy * dt;
          if (f.y >= GROUND_Y) {
            f.y = GROUND_Y;
            f.onGround = true;
            f.vy = 0;
          }
        }
        if (f.stateTime >= 0.32) {
          f.superArmor = false;
          f.setState(f.onGround ? 'idle' : 'fall');
          if (f.onGround) this.faceOpponent(f);
        }
        break;
      default:
        break;
    }
  }

  private spiritOrbPos(f: Fighter): { x: number; y: number } {
    if (f.state === 'ultSpiritGather') {
      const h = f.handWorld(true);
      return { x: h.x + f.dir * 2, y: h.y - 28 + Math.sin(f.stateTime * 8) * 2 };
    }
    if (f.state === 'ultSpiritForm') {
      return { x: f.x + f.dir * 36, y: f.y - 100 + Math.sin(f.stateTime * 10) * 2 };
    }
    const h = f.handWorld(true);
    return { x: h.x + f.dir * 18, y: h.y };
  }

  private spiritOrbRadius(f: Fighter): number {
    if (f.state === 'ultSpiritGather') return lerp(7, 26, easeOut(clamp(f.stateTime / 1.0, 0, 1)));
    if (f.state === 'ultSpiritForm') return lerp(26, 40, easeOut(clamp(f.stateTime / 0.6, 0, 1)));
    return 34;
  }

  private updateSpiritBomb(f: Fighter, foe: Fighter, dt: number) {
    switch (f.state) {
      case 'ultSpiritGather':
        f.vx = 0;
        f.vy = 0;
        if (this.vfxAcc[f.idx] <= 0) {
          this.vfxAcc[f.idx] = 0.035;
          const o = this.spiritOrbPos(f);
          this.fx.auraMote(o.x, o.y, '#59c8ff', '#e8fbff', 1.0, 42);
          if (Math.random() < 0.35) {
            this.fx.ring(o.x, o.y, 30 + this.spiritOrbRadius(f) * 2, 'rgba(140,225,255,0.55)', 0.28, 2.5);
          }
        }
        if (f.stateTime >= 1.0) {
          f.setState('ultSpiritForm');
          this.audio.chargeBurst('blue');
          this.addShake(5);
          const o = this.spiritOrbPos(f);
          this.fx.ring(o.x, o.y, 90, '#9fe4ff', 0.35, 4);
        }
        break;
      case 'ultSpiritForm':
        f.vx = 0;
        f.vy = 0;
        if (this.vfxAcc[f.idx] <= 0) {
          this.vfxAcc[f.idx] = 0.03;
          const o = this.spiritOrbPos(f);
          this.fx.auraMote(o.x, o.y, '#59c8ff', '#ffffff', 1.1, 36);
        }
        if (f.stateTime >= 0.6) {
          const o = this.spiritOrbPos(f);
          const speed = 640;
          const t = Math.max(0.2, Math.abs(foe.x - o.x) / speed);
          const ty = clamp(foe.y - 92, SKY_MIN_Y + 20, GROUND_Y - 40);
          this.projectiles.push({
            kind: 'spirit',
            owner: f.idx,
            x: o.x + f.dir * 20,
            y: o.y,
            vx: f.dir * speed,
            vy: clamp((ty - o.y) / t, -240, 240),
            radius: 34,
            life: 3.2,
            maxLife: 3.2,
            damage: 40,
            age: 0,
            hit: false,
            color: '#5ac8ff',
            targetY: ty,
          });
          f.setState('ultSpiritLaunch');
          f.superArmor = false;
          this.audio.beamStart('spirit');
          this.audio.whoosh(1.2);
          this.addShake(11);
          this.fx.screenFlash('rgba(140,220,255,0.55)', 0.7, 0.3);
          const sc = this.worldToScreen(o.x, o.y);
          this.fx.radialSpeedLines(sc.x, sc.y, this.viewW, LOGICAL_H, 22, '#bfe9ff', 0.55);
        }
        break;
      case 'ultSpiritLaunch':
        f.vx = 0;
        f.vy = 0;
        if (f.stateTime >= 0.45) f.setState('ultSpiritRecover');
        break;
      case 'ultSpiritRecover':
        if (!f.onGround) {
          f.vy = Math.min(MAX_FALL_SPEED, f.vy + GRAVITY * dt);
          f.y += f.vy * dt;
          if (f.y >= GROUND_Y) {
            f.y = GROUND_Y;
            f.onGround = true;
            f.vy = 0;
            this.fx.dust(f.x, GROUND_Y, f.dir, 6, 0.8);
            this.audio.land();
          }
        }
        if (f.stateTime >= 0.3) {
          f.superArmor = false;
          f.setState(f.onGround ? 'idle' : 'fall');
          if (f.onGround) this.faceOpponent(f);
        }
        break;
      default:
        break;
    }
  }

  private updateFinalFlash(f: Fighter, foe: Fighter, dt: number) {
    switch (f.state) {
      case 'ultFinalStance':
        f.vx = 0;
        f.vy = 0;
        if (this.vfxAcc[f.idx] <= 0) {
          this.vfxAcc[f.idx] = 0.04;
          this.fx.auraMote(f.x + f.dir * 30, f.y - 100, '#ffd23f', '#fff7cc', 1.0, 36);
        }
        if (f.stateTime >= 0.45) {
          f.setState('ultFinalGather');
          this.addShake(4);
        }
        break;
      case 'ultFinalGather':
        f.vx = 0;
        f.vy = 0;
        if (this.vfxAcc[f.idx] <= 0) {
          this.vfxAcc[f.idx] = 0.03;
          const m = this.muzzle(f);
          this.fx.auraMote(m.x, m.y, '#ffd23f', '#fffbe0', 1.2, 30);
          if (Math.random() < 0.3) {
            this.fx.ring(m.x, m.y, 40 + clamp(f.stateTime / 1.0, 0, 1) * 70, 'rgba(255,225,130,0.6)', 0.26, 3);
          }
        }
        if (f.stateTime >= 1.0) {
          f.setState('ultFinalFire');
          this.beams.push({ kind: 'final', owner: f.idx, age: 0, duration: 1.0, hitDone: false, hitCooldown: 0, color: '#ffd23f' });
          this.audio.beamStart('final');
          this.addShake(24);
          this.fx.screenFlash('rgba(255,238,160,0.72)', 0.85, 0.35);
          const m = this.muzzle(f);
          this.fx.ring(m.x, m.y, 150, '#fff3b0', 0.42, 8);
          this.fx.ring(m.x, m.y, 95, '#ffd23f', 0.32, 6);
        }
        break;
      case 'ultFinalFire':
        f.vx = 0;
        f.vy = 0;
        f.x = clamp(f.x - f.dir * 34 * dt, WORLD_MIN, WORLD_MAX);
        if (this.vfxAcc[f.idx] <= 0) {
          this.vfxAcc[f.idx] = 0.035;
          const m = this.muzzle(f);
          this.fx.sparkTrail(m.x + f.dir * 40, m.y, '#ffe36a', 2);
        }
        if (f.stateTime >= 1.0) f.setState('ultFinalRecover');
        break;
      case 'ultFinalRecover':
        f.vx = damp(f.vx, 0, 10, dt);
        if (f.onGround) {
          f.x = clamp(f.x + f.vx * dt, WORLD_MIN, WORLD_MAX);
        } else {
          f.vy = Math.min(MAX_FALL_SPEED, f.vy + GRAVITY * dt);
          f.y += f.vy * dt;
          if (f.y >= GROUND_Y) {
            f.y = GROUND_Y;
            f.onGround = true;
            f.vy = 0;
          }
        }
        if (f.stateTime >= 0.36) {
          f.superArmor = false;
          f.setState(f.onGround ? 'idle' : 'fall');
          if (f.onGround) this.faceOpponent(f);
        }
        break;
      default:
        break;
    }
  }

  private applyDamage(attackerIdx: number, targetIdx: number, amount: number, opts: DamageOptions): boolean {
    const attacker = this.fighters[attackerIdx];
    const target = this.fighters[targetIdx];
    if (!opts.force) {
      if (this.phase !== 'fight') return false;
      if (
        target.hp <= 0 ||
        target.invuln > 0 ||
        target.state === 'down' ||
        target.state === 'recover' ||
        target.state === 'defeat' ||
        target.state === 'clash'
      ) {
        return false;
      }
    }
    const heavy = opts.heavy ?? false;
    const dirSign = opts.knockX >= 0 ? 1 : -1;
    const hx = opts.hitX ?? target.x - dirSign * 20;
    const hy = opts.hitY ?? target.y - 105;

    if (target.state === 'block' && !opts.force) {
      const factor = opts.blockFactor ?? 0.12;
      const dmg = amount * factor;
      target.hp = Math.max(0, target.hp - dmg);
      attacker.damageDealt += dmg;
      target.guardFlash = 1;
      target.ki = Math.min(MAX_KI, target.ki + 2);
      const push = dirSign * Math.abs(opts.knockX) * 0.35;
      target.vx += push;
      if (target.onGround) target.x = clamp(target.x + dirSign * 15, WORLD_MIN, WORLD_MAX);
      attacker.lastHitBlocked = true;
      if (attacker.onGround) attacker.vx = -dirSign * Math.max(80, Math.abs(opts.knockX) * 0.7);
      const sx = target.x - target.dir * 56;
      const sy = target.y - 96;
      this.fx.blockSpark(sx, sy, dirSign);
      this.audio.block();
      this.addShake((opts.shake ?? 4) * 0.35);
      if (heavy) this.fx.text(target.x, target.y - 200, 'GUARD', '#aee7ff', 18, 0.55);
      return true;
    }

    if (opts.force) target.superArmor = false;
    attacker.lastHitBlocked = false;
    const armor = target.superArmor && !opts.force;
    const dmg = Math.min(target.hp, amount);
    target.hp = Math.max(0, target.hp - amount);
    attacker.damageDealt += dmg;
    target.ki = Math.min(MAX_KI, target.ki + dmg * 0.2);
    attacker.ki = Math.min(MAX_KI, attacker.ki + dmg * 0.1);
    attacker.comboCount = attacker.comboTimer > 0 ? attacker.comboCount + 1 : 1;
    attacker.comboTimer = 1.25;
    attacker.maxCombo = Math.max(attacker.maxCombo, attacker.comboCount);
    target.hitFlash = 1;
    target.chargingKi = false;
    target.blocking = false;
    target.comboQueued = false;
    target.chainTimer = 0;

    if (armor) {
      this.fx.hitSpark(hx, hy, dirSign, heavy, '#ffd27a');
      this.audio.hit(heavy);
      this.addShake((opts.shake ?? 4) * 0.25);
      target.vx += opts.knockX * 0.12;
      return true;
    }

    target.superArmor = false;
    target.dir = attacker.x >= target.x ? 1 : -1;
    if (opts.launch) {
      target.onGround = false;
      target.y = Math.min(target.y, GROUND_Y);
      target.vy = opts.knockY ?? -320;
      target.vx = opts.knockX;
      target.downCount = 0;
      target.setState('launched');
    } else {
      target.hurtDuration = opts.hitstun ?? 0.24;
      target.vx = opts.knockX;
      if (target.onGround) target.vy = 0;
      target.setState('hurt');
    }

    this.fx.hitSpark(hx, hy, dirSign, heavy);
    if (attacker.comboCount >= 2) {
      this.fx.text(target.x, target.y - 200, `${attacker.comboCount} HIT`, '#ffe36a', 22 + Math.min(10, attacker.comboCount), 0.7);
    }
    this.audio.hit(heavy);
    this.addShake(opts.shake ?? 5);
    this.hitstop = Math.max(this.hitstop, armor ? Math.min(0.03, opts.hitstop ?? 0.03) : opts.hitstop ?? 0.045);
    return true;
  }

  private separateFighters(dt: number) {
    const [a, b] = this.fighters;
    const skip = (f: Fighter) =>
      f.state === 'launched' || f.state === 'down' || f.state === 'recover' || f.state === 'defeat' || f.state === 'clash';
    if (skip(a) || skip(b)) return;
    if (Math.abs(a.y - b.y) > 110) return;
    const dx = b.x - a.x;
    const minD = 62;
    if (Math.abs(dx) < minD) {
      const push = ((minD - Math.abs(dx)) / 2) * Math.min(1, dt * 14);
      const s = dx >= 0 ? 1 : -1;
      a.x = clamp(a.x - s * push, WORLD_MIN, WORLD_MAX);
      b.x = clamp(b.x + s * push, WORLD_MIN, WORLD_MAX);
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const foe = this.fighters[1 - p.owner];
      p.age += dt;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.kind === 'spirit') {
        const desired = clamp(foe.y - 92, SKY_MIN_Y + 20, GROUND_Y - 45);
        p.vy = damp(p.vy, clamp((desired - p.y) * 2.4, -230, 230), 2.2, dt);
        p.targetY = desired;
        if (Math.random() < 0.7) {
          this.fx.sparkTrail(p.x + rand(-p.radius * 0.6, p.radius * 0.6), p.y + rand(-p.radius * 0.6, p.radius * 0.6), Math.random() < 0.5 ? '#59c8ff' : '#e9fbff', 1);
        }
        if (Math.random() < 0.3) this.fx.auraMote(p.x, p.y, '#4fb9ff', '#f0ffff', 0.7, p.radius * 1.3);
      } else {
        this.fx.sparkTrail(p.x - Math.sign(p.vx) * 10, p.y, p.color, 1);
      }
      if (p.y > GROUND_Y - 8) {
        p.y = GROUND_Y - 8;
        if (p.vy > 0) p.vy = 0;
      }

      const box = foe.hurtbox();
      const canHit = !foe.invulnerable() && foe.state !== 'clash' && foe.hp > 0;
      const hit = canHit && circleRect(p.x, p.y, p.radius + 6, box);
      const gone = p.life <= 0 || p.x < WORLD_MIN - 160 || p.x > WORLD_MAX + 160 || p.y < SKY_MIN_Y - 90;
      if (!hit && !gone) continue;

      if (hit) {
        if (p.kind === 'spirit') {
          this.fx.explosion(p.x, p.y, 170, '#57c8ff', '#f4fdff', 62);
          this.fx.screenFlash('rgba(190,235,255,0.7)', 0.8, 0.35);
          this.addShake(28);
          this.audio.explosion(true);
          const dir = Math.sign(p.vx) || 1;
          this.applyDamage(p.owner, 1 - p.owner, p.damage, {
            knockX: dir * 860,
            knockY: -440,
            launch: true,
            hitstop: 0.13,
            shake: 28,
            heavy: true,
            source: 'spirit',
            blockFactor: 0.5,
            hitX: p.x,
            hitY: p.y,
          });
          if (foe.hp > 0) {
            this.slowmoReal = 0.32;
            this.timeScale = 0.45;
          }
        } else {
          this.fx.explosion(p.x, p.y, 36, p.color, '#ffffff', 12);
          this.applyDamage(p.owner, 1 - p.owner, p.damage, {
            knockX: Math.sign(p.vx) * 150,
            knockY: 0,
            launch: false,
            hitstun: 0.22,
            hitstop: 0.035,
            shake: 4.5,
            heavy: false,
            source: 'ki',
            hitX: p.x,
            hitY: p.y,
          });
        }
      } else {
        const ex = clamp(p.x, WORLD_MIN, WORLD_MAX);
        const ey = clamp(p.y, SKY_MIN_Y, GROUND_Y - 8);
        if (p.kind === 'spirit') this.fx.explosion(ex, ey, 80, '#57c8ff', '#f4fdff', 24);
        else this.fx.flashAt(ex, ey, 26, p.color, 0.16);
      }
      this.projectiles.splice(i, 1);
    }
  }

  private updateBeams(dt: number) {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      const owner = this.fighters[b.owner];
      const foe = this.fighters[1 - b.owner];
      b.age += dt;
      const m = this.muzzle(owner);
      if (Math.random() < 0.55) this.fx.sparkTrail(m.x + owner.dir * rand(20, 80), m.y + rand(-18, 18), b.kind === 'final' ? '#ffe36a' : '#d8a4ff', 1);
      if (Math.random() < 0.25) this.fx.auraMote(m.x, m.y, b.color, '#ffffff', 0.8, 24);

      if (!b.hitDone && b.age > 0.04) {
        const half = b.kind === 'galick' ? 34 : 64;
        const forward = (foe.x - owner.x) * owner.dir;
        const box = foe.hurtbox();
        const overlapsY = box.y < m.y + half && box.y + box.h > m.y - half;
        const canHit = !foe.invulnerable() && foe.state !== 'clash' && foe.hp > 0;
        if (forward > -20 && forward < 1200 && overlapsY && canHit) {
          b.hitDone = true;
          if (b.kind === 'galick') {
            this.fx.explosion(foe.x - owner.dir * 20, m.y, 62, '#b25cff', '#f0d2ff', 24);
            this.applyDamage(b.owner, 1 - b.owner, 22, {
              knockX: owner.dir * 560,
              knockY: -320,
              launch: true,
              hitstop: 0.095,
              shake: 16,
              heavy: true,
              source: 'galick',
              blockFactor: 0.35,
              hitX: foe.x - owner.dir * 15,
              hitY: m.y,
            });
          } else {
            this.fx.explosion(foe.x - owner.dir * 20, m.y, 125, '#ffd23f', '#fffbe0', 42);
            this.fx.screenFlash('rgba(255,240,170,0.55)', 0.65, 0.3);
            this.applyDamage(b.owner, 1 - b.owner, 42, {
              knockX: owner.dir * 880,
              knockY: -430,
              launch: true,
              hitstop: 0.13,
              shake: 26,
              heavy: true,
              source: 'final',
              blockFactor: 0.45,
              hitX: foe.x - owner.dir * 15,
              hitY: m.y,
            });
          }
        }
      }

      if (b.age >= b.duration) {
        this.fx.ring(m.x + owner.dir * 30, m.y, 70, b.kind === 'final' ? '#ffe36a' : '#d8a4ff', 0.3, 4);
        this.beams.splice(i, 1);
      }
    }
  }

  private checkKO() {
    if (this.phase !== 'fight' || this.clash) return;
    const d0 = this.fighters[0].hp <= 0;
    const d1 = this.fighters[1].hp <= 0;
    if (!d0 && !d1) return;
    this.beginKO(d0 && d1 ? -1 : d0 ? 1 : 0);
  }

  private beginKO(winner: number) {
    this.phase = 'ko';
    this.koTimer = 0;
    this.winnerIdx = winner;
    this.timeUp = false;
    this.resultReason = winner === -1 ? 'double-ko' : 'ko';
    this.slowmoReal = 1.05;
    this.timeScale = 0.28;
    this.hitstop = Math.max(this.hitstop, 0.05);
    this.fx.screenFlash('#ffffff', 0.8, 0.35);
    this.addShake(24);
    this.audio.ko();
    this.callout = null;

    const losers = winner === -1 ? [0, 1] : [1 - winner];
    for (const li of losers) {
      const f = this.fighters[li];
      const w = this.fighters[1 - li];
      f.superArmor = false;
      f.chargingKi = false;
      f.blocking = false;
      if (f.state !== 'launched' && f.state !== 'down' && f.state !== 'defeat') {
        f.onGround = false;
        f.y = Math.min(f.y, GROUND_Y - 6);
        f.vx = (w.x >= f.x ? -1 : 1) * 520;
        f.vy = -380;
        f.downCount = 0;
        f.setState('launched');
      } else if (f.state === 'launched' && f.onGround) {
        f.onGround = false;
        f.y = GROUND_Y - 4;
        f.vy = -300;
      }
    }
    if (winner >= 0) {
      const w = this.fighters[winner];
      w.superArmor = false;
      w.chargingKi = false;
    }
    for (const p of this.projectiles) {
      this.fx.explosion(p.x, p.y, p.kind === 'spirit' ? 90 : 30, p.color, '#ffffff', 14);
    }
    this.projectiles = [];
    this.beams = [];
  }

  private beginTimeUp() {
    this.phase = 'ko';
    this.koTimer = 0;
    this.timeUp = true;
    this.resultReason = 'time';
    const [a, b] = this.fighters;
    let w = -1;
    if (a.hp > b.hp) w = 0;
    else if (b.hp > a.hp) w = 1;
    else if (a.ki > b.ki) w = 0;
    else if (b.ki > a.ki) w = 1;
    this.winnerIdx = w;
    this.slowmoReal = 0.5;
    this.timeScale = 0.5;
    this.callout = null;
    this.clash = null;
    this.projectiles = [];
    this.beams = [];
    for (const f of this.fighters) {
      f.vx = 0;
      f.vy = 0;
      f.onGround = true;
      f.y = GROUND_Y;
      f.superArmor = false;
      f.chargingKi = false;
      f.setState(w === f.idx ? 'victory' : 'defeat');
    }
    this.fx.text((a.x + b.x) / 2, GROUND_Y - 220, 'TIME UP', '#ffe36a', 34, 1.3);
    this.addShake(4);
  }

  private updateKO(sim: number, realDt: number) {
    this.koTimer += realDt;
    const [a, b] = this.fighters;
    if (this.timeUp) {
      for (const f of this.fighters) {
        f.stateTime += sim;
        f.updatePose(sim);
      }
      return;
    }
    for (const f of this.fighters) {
      const isLoser = this.winnerIdx === -1 || f.idx !== this.winnerIdx;
      if (isLoser) {
        if (f.state === 'launched' || f.state === 'down') {
          f.stateTime += sim;
          this.updateLaunchPhysics(f, sim, true);
        } else if (f.state !== 'defeat') {
          f.onGround = false;
          f.y = Math.min(f.y, GROUND_Y - 6);
          f.vx = -f.dir * 480;
          f.vy = -360;
          f.downCount = 0;
          f.setState('launched');
        }
      } else {
        if (f.state !== 'victory') {
          if (!f.onGround) {
            f.vy = Math.min(MAX_FALL_SPEED, f.vy + GRAVITY * sim);
            f.y += f.vy * sim;
            f.vx = damp(f.vx, 0, 3, sim);
            f.x = clamp(f.x + f.vx * sim, WORLD_MIN, WORLD_MAX);
            if (f.y >= GROUND_Y) {
              f.y = GROUND_Y;
              f.onGround = true;
              f.vy = 0;
              f.vx = 0;
              this.fx.dust(f.x, GROUND_Y, f.dir, 7, 0.8);
              this.audio.land();
            }
          } else {
            f.vx = damp(f.vx, 0, 10, sim);
            f.x = clamp(f.x + f.vx * sim, WORLD_MIN, WORLD_MAX);
          }
          if (this.koTimer > 0.85 && f.onGround) {
            f.vx = 0;
            f.vy = 0;
            f.setState('victory');
            this.faceOpponent(f);
          }
        }
      }
      f.stateTime += sim;
      f.updatePose(sim);
    }
  }

  private checkFinalize() {
    if (this.phase !== 'ko') return;
    const limit = this.timeUp ? 2.0 : this.winnerIdx === -1 ? 3.3 : 2.9;
    if (this.koTimer >= limit) this.finalizeMatch();
  }

  private finalizeMatch() {
    this.phase = 'over';
    const [a, b] = this.fighters;
    const result: MatchResult = {
      winner: this.winnerIdx,
      reason: this.resultReason,
      stats: {
        maxCombo: [a.maxCombo, b.maxCombo],
        damage: [Math.round(a.damageDealt), Math.round(b.damageDealt)],
        clashesWon: [a.clashesWon, b.clashesWon],
        time: Math.round(MATCH_TIME - this.matchTime),
      },
    };
    this.result = result;
    this.audio.stopMusic();
    if (this.mode === 'ai' && this.winnerIdx === 1) this.audio.defeat();
    else this.audio.victory();
    this.onResult?.(result);
  }

  private checkClashTriggers() {
    if (this.clash || this.phase !== 'fight') return;
    const [a, b] = this.fighters;
    const ultWindup = (f: Fighter) =>
      f.state === 'ultSpiritGather' || f.state === 'ultSpiritForm' || f.state === 'ultFinalStance' || f.state === 'ultFinalGather';
    if (ultWindup(a) && ultWindup(b) && Math.abs(a.lastUltTime - b.lastUltTime) <= ULT_CLASH_WINDOW) {
      this.triggerUltimateClash();
      return;
    }
    const dashActive = (f: Fighter) =>
      f.state === 'dash' || (this.time - f.lastDashTime < 0.06 && (f.state === 'idle' || f.state === 'run' || f.state === 'land'));
    if (dashActive(a) && dashActive(b) && Math.abs(a.lastDashTime - b.lastDashTime) <= DASH_CLASH_WINDOW) {
      const dx = b.x - a.x;
      const dist = Math.abs(dx);
      if (dist < 40 || dist > 980) return;
      const s = dx >= 0 ? 1 : -1;
      const towardA = a.dashDirX * s > 0.35;
      const towardB = b.dashDirX * s < -0.35;
      if (towardA && towardB && Math.abs(a.y - b.y) < 130) {
        this.triggerDashClash((a.x + b.x) / 2, clamp((a.y + b.y) / 2, GROUND_Y - 220, GROUND_Y));
      }
    }
  }

  private triggerDashClash(cx: number, commonY: number) {
    const [a, b] = this.fighters;
    cx = clamp(cx, WORLD_MIN + 130, WORLD_MAX - 130);
    commonY = clamp(commonY, GROUND_Y - 220, GROUND_Y);
    a.x = cx - 78;
    b.x = cx + 78;
    a.y = commonY;
    b.y = commonY;
    a.onGround = commonY >= GROUND_Y - 1;
    b.onGround = commonY >= GROUND_Y - 1;
    a.vx = 0;
    b.vx = 0;
    a.vy = 0;
    b.vy = 0;
    a.dir = 1;
    b.dir = -1;
    for (const f of this.fighters) {
      f.setState('clash');
      f.animTime = 0;
      f.superArmor = true;
      f.chargingKi = false;
      f.comboQueued = false;
      f.chainTimer = 0;
      f.hitFlash = 0;
      f.invuln = 0;
    }
    this.clash = {
      kind: 'dash',
      centerX: cx,
      centerY: commonY,
      timeLeft: CLASH_TIME,
      total: CLASH_TIME,
      presses: [0, 0],
      winner: null,
      phase: 'fight',
      phaseTime: 0,
      finishSide: null,
      punchAnim: [0, 0],
      lastPressAt: [-1, -1],
      hitApplied: false,
    };
    this.projectiles = [];
    this.beams = [];
    this.callout = null;
    this.audio.clashStart();
    this.fx.screenFlash('#ffffff', 0.65, 0.3);
    this.addShake(14);
    const sc = this.worldToScreen(cx, commonY - 95);
    this.fx.radialSpeedLines(sc.x, sc.y, this.viewW, LOGICAL_H, 26, '#fff2c8', 0.55);
    this.fx.ring(cx, commonY - 95, 130, '#ffffff', 0.4, 5);
  }

  private triggerUltimateClash() {
    const [a, b] = this.fighters;
    const cx = clamp((a.x + b.x) / 2, WORLD_MIN + 360, WORLD_MAX - 360);
    const cy = GROUND_Y;
    a.x = cx - 310;
    b.x = cx + 310;
    a.y = cy;
    b.y = cy;
    a.onGround = true;
    b.onGround = true;
    a.vx = 0;
    b.vx = 0;
    a.vy = 0;
    b.vy = 0;
    a.dir = 1;
    b.dir = -1;
    a.setState('ultSpiritLaunch');
    a.stateTime = 3;
    b.setState('ultFinalFire');
    b.stateTime = 3;
    a.animTime = 0;
    b.animTime = 0;
    for (const f of this.fighters) {
      f.superArmor = true;
      f.chargingKi = false;
      f.comboQueued = false;
      f.chainTimer = 0;
      f.hitFlash = 0;
      f.invuln = 0;
    }
    this.clash = {
      kind: 'ultimate',
      centerX: cx,
      centerY: cy,
      timeLeft: CLASH_TIME,
      total: CLASH_TIME,
      presses: [0, 0],
      winner: null,
      phase: 'fight',
      phaseTime: 0,
      finishSide: null,
      punchAnim: [0, 0],
      lastPressAt: [-1, -1],
      hitApplied: false,
    };
    this.projectiles = [];
    this.beams = [];
    this.callout = null;
    this.audio.clashStart();
    this.fx.screenFlash('#ffffff', 0.75, 0.4);
    this.addShake(18);
    const sc = this.worldToScreen(cx, cy - 105);
    this.fx.radialSpeedLines(sc.x, sc.y, this.viewW, LOGICAL_H, 30, '#fff3c0', 0.55);
    this.fx.ring(cx, cy - 105, 170, '#fff3c0', 0.5, 6);
    this.fx.ring(cx, cy - 105, 110, '#8fdcff', 0.4, 5);
  }

  private onClashPress(idx: number, c: ClashState) {
    const f = this.fighters[idx];
    if (c.kind === 'dash') {
      const x = c.centerX + (idx === 0 ? -1 : 1) * rand(6, 22);
      const y = c.centerY - 108 + rand(-26, 26);
      this.fx.hitSpark(x, y, idx === 0 ? 1 : -1, false, idx === 0 ? '#ffd27a' : '#d6b4ff');
      this.fx.addAfterimage(f, idx === 0 ? '#ffb347' : '#b98cff', 0.16, 0.45);
      this.addShake(1.6);
      this.audio.clashPunch(c.presses[idx] % 3 === 0);
    } else {
      const col = idx === 0 ? '#6fd4ff' : '#ffe066';
      const col2 = idx === 0 ? '#eafcff' : '#fff7cc';
      this.fx.ring(c.centerX + rand(-30, 30), c.centerY - 110 + rand(-30, 30), 70 + rand(0, 40), col, 0.22, 4);
      for (let i = 0; i < 3; i++) {
        this.fx.sparkTrail(c.centerX + rand(-40, 40), c.centerY - 110 + rand(-40, 40), col2, 1);
      }
      this.fx.flashAt(c.centerX, c.centerY - 110, 70, col, 0.12);
      this.addShake(2.2);
      this.audio.clashPunch(c.presses[idx] % 2 === 0);
    }
  }

  private updateClash(dt: number) {
    const c = this.clash;
    if (!c) return;
    const [a, b] = this.fighters;

    if (c.phase === 'fight') {
      for (const idx of [0, 1]) {
        let n = 0;
        if (idx === this.aiIndex && this.ai) {
          if (this.ai.cmd.punch) n = 1;
        } else {
          n = this.input.consumePresses(idx, 'punch');
        }
        if (n > 0) {
          c.presses[idx] += n;
          c.lastPressAt[idx] = this.time;
          c.punchAnim[idx] += 1;
          this.onClashPress(idx, c);
        }
      }
      c.timeLeft = Math.max(0, c.timeLeft - dt);
      for (const f of this.fighters) {
        f.stateTime += dt;
        f.animTime += dt;
      }
      if (c.timeLeft <= 0) {
        let w: number;
        if (c.presses[0] > c.presses[1]) w = 0;
        else if (c.presses[1] > c.presses[0]) w = 1;
        else if (a.hp !== b.hp) w = a.hp > b.hp ? 0 : 1;
        else w = Math.random() < 0.5 ? 0 : 1;
        c.winner = w;
        c.finishSide = w;
        c.phase = 'finish';
        c.phaseTime = 0;
        c.hitApplied = false;
        this.fighters[w].clashesWon += 1;
        this.audio.clashWin();
        this.fx.screenFlash('#ffffff', 0.55, 0.3);
        this.addShake(14);
        const sc = this.worldToScreen(c.centerX, c.centerY - 100);
        this.fx.radialSpeedLines(sc.x, sc.y, this.viewW, LOGICAL_H, 24, '#ffffff', 0.5);
      }
      a.updatePose(dt);
      b.updatePose(dt);
      return;
    }

    c.phaseTime += dt;
    const w = c.finishSide ?? 0;
    const win = this.fighters[w];
    const lose = this.fighters[1 - w];
    win.animTime += dt;
    win.stateTime += dt;
    lose.animTime += dt;

    if (!c.hitApplied && c.phaseTime >= 0.3) {
      c.hitApplied = true;
      const dir = lose.x >= win.x ? 1 : -1;
      if (c.kind === 'dash') {
        this.fx.explosion(lose.x - dir * 20, lose.y - 105, 115, '#ffd27a', '#ffffff', 42);
        this.applyDamage(w, 1 - w, 22, {
          knockX: dir * 900,
          knockY: -460,
          launch: true,
          hitstop: 0.12,
          shake: 22,
          heavy: true,
          force: true,
          source: 'clash-dash',
          blockFactor: 1,
          hitX: lose.x - dir * 20,
          hitY: lose.y - 105,
        });
        win.vx = 0;
        win.vy = 0;
        win.setState('idle');
        this.audio.hit(true);
      } else {
        const col = w === 0 ? '#57c8ff' : '#ffd23f';
        const col2 = w === 0 ? '#f4fdff' : '#fffbe0';
        this.fx.explosion(lose.x - dir * 20, lose.y - 105, 200, col, col2, 68);
        this.fx.screenFlash('#ffffff', 0.85, 0.4);
        this.addShake(32);
        this.audio.explosion(true);
        this.applyDamage(w, 1 - w, 48, {
          knockX: dir * 980,
          knockY: -520,
          launch: true,
          hitstop: 0.16,
          shake: 32,
          heavy: true,
          force: true,
          source: 'clash-ult',
          blockFactor: 1,
          hitX: lose.x - dir * 20,
          hitY: lose.y - 105,
        });
        this.slowmoReal = 0.55;
        this.timeScale = 0.35;
        win.vx = 0;
        win.vy = 0;
      }
    }

    if (lose.state === 'launched' || lose.state === 'down') {
      lose.stateTime += dt;
      this.updateLaunchPhysics(lose, dt, true);
    } else if (lose.state === 'defeat') {
      lose.stateTime += dt;
    }
    win.vx = 0;
    win.vy = 0;
    if (win.onGround) win.y = GROUND_Y;

    if (c.phaseTime >= 1.05) {
      this.finishClash();
      return;
    }
    win.updatePose(dt);
    lose.updatePose(dt);
  }

  private finishClash() {
    const c = this.clash;
    if (!c) return;
    const w = c.finishSide ?? 0;
    const win = this.fighters[w];
    const lose = this.fighters[1 - w];
    win.superArmor = false;
    lose.superArmor = false;
    win.invuln = Math.max(win.invuln, 0.6);
    win.vx = 0;
    win.vy = 0;
    if (win.state !== 'idle' && win.state !== 'fall') {
      win.setState(win.onGround ? 'idle' : 'fall');
    }
    if (win.onGround) this.faceOpponent(win);
    this.clash = null;
    this.checkKO();
  }

  render() {
    const ctx = this.ctx;
    const sx = this.canvas.width / this.viewW;
    const sy = this.canvas.height / LOGICAL_H;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0b0d1a';
    ctx.fillRect(0, 0, this.viewW, LOGICAL_H);

    const camView = { x: this.cam.x, y: this.cam.y, zoom: this.cam.zoom, lift: this.cam.lift };
    drawBackground(ctx, camView, this.viewW, this.realTime);

    ctx.save();
    ctx.translate(this.viewW / 2 + this.cam.shakeX, LOGICAL_H / 2 + this.cam.shakeY);
    ctx.scale(this.cam.zoom, this.cam.zoom);
    ctx.translate(-this.cam.x, -this.cam.y);

    drawGround(ctx, camView, this.viewW, this.realTime);

    for (const f of this.fighters) f.drawShadow(ctx);
    this.fx.drawAfterimages(ctx);
    for (const f of this.fighters) f.draw(ctx, this.realTime);

    for (const f of this.fighters) {
      if (f.state === 'ultSpiritGather' || f.state === 'ultSpiritForm') {
        const o = this.spiritOrbPos(f);
        drawEnergyOrb(ctx, o.x, o.y, this.spiritOrbRadius(f), '#2f9bff', '#dff7ff', this.realTime, 1.1);
        const r = this.spiritOrbRadius(f);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) {
          const a = this.realTime * (2.4 + i * 0.7) * (i % 2 ? -1 : 1) + i * 2.1;
          ctx.strokeStyle = `rgba(160,230,255,${0.55 - i * 0.1})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(o.x, o.y, r * (1.4 + i * 0.34), r * (0.7 + i * 0.12), a, 0, Math.PI * 1.35);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    for (const b of this.beams) this.drawBeamWorld(ctx, b);
    for (const p of this.projectiles) this.drawProjectileWorld(ctx, p);
    if (this.clash) this.drawClashWorld(ctx, this.clash);

    this.fx.drawWorldNormal(ctx);
    this.fx.drawWorldAdditive(ctx);
    this.fx.drawTexts(ctx);
    ctx.restore();

    this.fx.drawScreen(ctx);
    this.drawCinematicOverlay(ctx);
    drawForeground(ctx, this.viewW, LOGICAL_H, this.realTime);
    this.drawPhaseBanners(ctx);
  }

  private drawBeamWorld(ctx: CanvasRenderingContext2D, b: Beam) {
    const owner = this.fighters[b.owner];
    const m = this.muzzle(owner);
    const grow = clamp(b.age / 0.07, 0, 1);
    const fade = clamp((b.duration - b.age) / 0.12, 0, 1);
    const length = 1500 * easeOut(grow);
    const thickness = (b.kind === 'final' ? 1.0 : 0.9) * (0.65 + 0.35 * grow);
    drawBeam(ctx, m.x, m.y, owner.dir, this.realTime, b.kind, length, thickness, Math.min(1, fade));
  }

  private drawProjectileWorld(ctx: CanvasRenderingContext2D, p: Projectile) {
    if (p.kind === 'spirit') {
      drawSpiritProjectile(ctx, p.x, p.y, p.radius, this.realTime);
    } else {
      const look = lookFor(this.fighters[p.owner].id);
      drawKiProjectile(ctx, p.x, p.y, p.color, look.blastCore, Math.sign(p.vx) || 1, this.realTime);
    }
  }

  private drawCinematicOverlay(ctx: CanvasRenderingContext2D) {
    if (this.cineDark > 0.01) {
      const f = this.cinematicFocus();
      const p = this.worldToScreen(f.x, f.y);
      const r = Math.max(380, Math.min(this.viewW, LOGICAL_H) * 0.64);
      const g = ctx.createRadialGradient(p.x, p.y, 60, p.x, p.y, r);
      g.addColorStop(0, `rgba(4,5,16,${this.cineDark * 0.12})`);
      g.addColorStop(0.4, `rgba(4,5,16,${this.cineDark * 0.5})`);
      g.addColorStop(1, `rgba(4,5,16,${this.cineDark})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.viewW, LOGICAL_H);
    }
    if (this.letterbox > 0.01) {
      const h = 22 * this.letterbox;
      ctx.fillStyle = '#05060f';
      ctx.fillRect(0, 0, this.viewW, h);
      ctx.fillRect(0, LOGICAL_H - h, this.viewW, h);
    }
  }

  private drawPhaseBanners(ctx: CanvasRenderingContext2D) {
    const cx = this.viewW / 2;
    if (this.phase === 'intro') {
      if (this.introTime < 1.0) {
        const a = clamp(this.introTime / 0.18, 0, 1);
        const sc = 0.88 + 0.12 * easeOut(clamp(this.introTime / 0.3, 0, 1));
        drawBanner(ctx, 'READY...', cx, 205, 84, '#fff7d6', '#ffb347', a, sc);
      } else {
        const t = this.introTime - 1.0;
        const a = clamp(t / 0.08, 0, 1) * clamp((0.7 - t) / 0.12, 0, 1);
        const sc = 1.35 - 0.35 * easeOut(clamp(t / 0.22, 0, 1));
        drawBanner(ctx, 'FIGHT!', cx, 200, 118, '#fff3a8', '#ff5a2a', a, sc);
      }
    } else if (this.phase === 'ko') {
      if (this.timeUp) {
        const a = clamp(this.koTimer / 0.12, 0, 1);
        const sc = 1.0 + 0.06 * easeOut(clamp(this.koTimer / 0.3, 0, 1));
        drawBanner(ctx, 'TIME UP', cx, 200, 96, '#fff7d6', '#ffb347', a, sc);
      } else {
        const t = this.koTimer;
        const a = clamp(t / 0.08, 0, 1);
        const sc = 1.7 - 0.7 * easeOut(clamp(t / 0.24, 0, 1));
        drawBanner(ctx, 'K.O.', cx, 195, 138, '#fff6c8', '#ff3b2a', a, sc);
      }
    }
  }

  getHudState(): HudState {
    const [a, b] = this.fighters;
    return {
      hp: [a.hp, b.hp],
      ki: [a.ki, b.ki],
      timer: Math.max(0, Math.ceil(this.matchTime)),
      state: [a.state, b.state],
      clash: this.clash,
      combo: [a.comboTimer > 0 ? a.comboCount : 0, b.comboTimer > 0 ? b.comboCount : 0],
      charging: [a.chargingKi, b.chargingKi],
    };
  }

  private drawStream(
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: string,
    core: string,
    width: number,
    time: number
  ) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, hexA(color, 0.12));
    g.addColorStop(0.5, hexA(color, 0.45));
    g.addColorStop(1, hexA(core, 0.8));
    ctx.strokeStyle = g;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2 + nx * Math.sin(time * 12) * 10, (y0 + y1) / 2 + ny * Math.cos(time * 10) * 10, x1, y1);
    ctx.stroke();
    ctx.strokeStyle = hexA(core, 0.8);
    ctx.lineWidth = width * 0.32;
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const off = Math.sin(time * 18 + i * 2.1) * width * 0.72;
      ctx.strokeStyle = hexA(i % 2 === 0 ? core : color, 0.55);
      ctx.lineWidth = Math.max(2, width * 0.1);
      ctx.beginPath();
      ctx.moveTo(x0, y0 + off);
      ctx.quadraticCurveTo((x0 + x1) / 2 + nx * off, (y0 + y1) / 2 + ny * off + Math.sin(time * 15 + i) * 12, x1, y1 + off * 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawClashWorld(ctx: CanvasRenderingContext2D, c: ClashState) {
    const time = this.realTime;
    const [goku, vegeta] = this.fighters;
    const gy = c.centerY - 112;

    if (c.kind === 'dash') {
      const pulse = 0.5 + 0.5 * Math.sin(time * 26);
      drawCollisionBurst(ctx, c.centerX, c.centerY - 105, 30 + pulse * 8, time, '#b98cff', '#ffd27a', 0.85);
      if (c.phase === 'finish') {
        const p = clamp(c.phaseTime / 0.35, 0, 1);
        if (p < 1) drawCollisionBurst(ctx, c.centerX, c.centerY - 105, 40 + 120 * p, time, '#ffd27a', '#ffffff', 1 - p * 0.5);
      }
      return;
    }

    if (c.phase === 'fight') {
      const total = Math.max(1, c.presses[0] + c.presses[1]);
      const bias = clamp(((c.presses[0] - c.presses[1]) / total) * 110 + (c.presses[0] - c.presses[1]) * 1.5, -62, 62);
      const colX = c.centerX + bias;
      const colY = gy + Math.sin(time * 10) * 5;
      const gh = goku.handWorld(true);
      const vh = vegeta.handWorld(true);
      const len = Math.max(0, vh.x - colX);
      drawBeam(ctx, vh.x, vh.y, -1, time, 'final', len, 0.68, 0.95);
      this.drawStream(ctx, gh.x, gh.y, colX - 14, colY, '#3fa9ff', '#e8fbff', 54, time);
      const r = 50 + Math.sin(time * 14) * 4 + Math.min(14, c.presses[0] * 0.4);
      drawSpiritProjectile(ctx, colX - 12, colY, r * 0.92, time);
      drawCollisionBurst(ctx, colX + 4, colY, 40 + 8 * Math.sin(time * 20), time, '#ffd23f', '#8fdcff', 0.95 - Math.abs(bias) / 160);
      return;
    }

    const win = c.finishSide;
    if (win === null || c.phaseTime > 0.95) return;
    const p = c.phaseTime;
    if (win === 0) {
      const t = clamp((p - 0.04) / 0.26, 0, 1);
      const tx = vegeta.x - 62;
      const ty = vegeta.y - 106;
      const ox = lerp(c.centerX - 10, tx, easeOut(t));
      const oy = lerp(gy, ty, easeOut(t));
      const gh = goku.handWorld(true);
      this.drawStream(ctx, gh.x, gh.y, ox - 14, oy, '#3fa9ff', '#e8fbff', 54, time);
      drawSpiritProjectile(ctx, ox, oy, 54, time);
      const vh = vegeta.handWorld(true);
      const len = Math.max(0, vh.x - (c.centerX + 30));
      if (len > 2) drawBeam(ctx, vh.x, vh.y, -1, time, 'final', len, 0.5, 0.5 * (1 - t));
      if (t >= 1) {
        const fade = clamp(1 - (p - 0.3) / 0.5, 0, 1);
        drawCollisionBurst(ctx, tx, ty, 120 * fade + 30, time, '#3fa9ff', '#ffffff', fade);
      }
    } else {
      const t = clamp((p - 0.04) / 0.24, 0, 1);
      const endX = lerp(c.centerX, goku.x + 56, easeOut(t));
      const vh = vegeta.handWorld(true);
      const len = Math.max(0, vh.x - endX);
      drawBeam(ctx, vh.x, vh.y, -1, time, 'final', len, 0.92, 0.98);
      if (endX > goku.x + 90) {
        drawSpiritProjectile(ctx, endX + 10, gy, Math.max(8, 52 * (1 - t * 0.75)), time);
      }
      if (t >= 1) {
        const fade = clamp(1 - (p - 0.3) / 0.55, 0, 1);
        drawCollisionBurst(ctx, endX, gy, 150 * fade + 40, time, '#ffd23f', '#fffbe0', fade);
      }
    }
  }
}
