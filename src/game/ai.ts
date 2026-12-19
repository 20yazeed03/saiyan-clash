import { COST_DASH, COST_SUPER, COST_ULTIMATE, GROUND_Y, rand, clamp } from './constants';
import type { Game } from './game';

export type AIDifficulty = 'easy' | 'normal' | 'hard';

export interface AICommand {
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

type Decision =
  | 'approach'
  | 'retreat'
  | 'attack'
  | 'block'
  | 'charge'
  | 'blast'
  | 'fly'
  | 'wait'
  | 'super'
  | 'ultimate'
  | 'dash';

interface AIConfig {
  think: number;
  aggression: number;
  defense: number;
  blockProb: number;
  mashRate: number;
  comboChance: number;
  dashClashChance: number;
  ultClashChance: number;
  specialChance: number;
  reaction: number;
}

export const AI_CONFIGS: Record<AIDifficulty, AIConfig> = {
  easy: {
    think: 0.36,
    aggression: 0.45,
    defense: 0.35,
    blockProb: 0.34,
    mashRate: 4.6,
    comboChance: 0.45,
    dashClashChance: 0.35,
    ultClashChance: 0.45,
    specialChance: 0.35,
    reaction: 0.24,
  },
  normal: {
    think: 0.23,
    aggression: 0.68,
    defense: 0.58,
    blockProb: 0.55,
    mashRate: 6.6,
    comboChance: 0.72,
    dashClashChance: 0.68,
    ultClashChance: 0.85,
    specialChance: 0.55,
    reaction: 0.13,
  },
  hard: {
    think: 0.15,
    aggression: 0.86,
    defense: 0.78,
    blockProb: 0.74,
    mashRate: 8.8,
    comboChance: 0.92,
    dashClashChance: 0.92,
    ultClashChance: 1.0,
    specialChance: 0.72,
    reaction: 0.07,
  },
};

/**
 * AI opponent controller. It reads the match state and produces virtual button input.
 * It approaches, retreats, flies, blocks, charges Ki, fires Ki blasts, chains punches,
 * uses Supers and Ultimates, and deliberately joins both clash types.
 */
export class AIController {
  readonly difficulty: AIDifficulty;
  cfg: AIConfig;
  cmd: AICommand = this.emptyCmd();
  private decision: Decision = 'approach';
  private decisionTime = 0;
  private thinkTimer = 0.4;
  private punchTimer = 0;
  private mashTimer = 0;
  private blockTimer = 0;
  private blockCooldown = 0;
  private counterAfterBlock = false;
  private opener = 0;
  private reactionTimer = 0;
  private ultCounterTimer = -1;
  private dashCounterTimer = -1;
  private lastFoeState = '';
  private chargeTarget = 0.8;
  private waitAngle = 0;

  constructor(difficulty: AIDifficulty) {
    this.difficulty = difficulty;
    this.cfg = AI_CONFIGS[difficulty];
  }

  reset() {
    this.cmd = this.emptyCmd();
    this.decision = 'approach';
    this.decisionTime = 0;
    this.thinkTimer = 0.5;
    this.punchTimer = 0;
    this.mashTimer = 0;
    this.blockTimer = 0;
    this.blockCooldown = 0;
    this.counterAfterBlock = false;
    this.opener = 0;
    this.reactionTimer = 0;
    this.ultCounterTimer = -1;
    this.dashCounterTimer = -1;
    this.lastFoeState = '';
  }

  private emptyCmd(): AICommand {
    return {
      left: false,
      right: false,
      up: false,
      down: false,
      block: false,
      charge: false,
      punch: false,
      dash: false,
      super: false,
      ultimate: false,
      blast: false,
    };
  }

  private choose(me: Game['fighters'][number], foe: Game['fighters'][number], dist: number, dy: number, rng: number): Decision {
    const cfg = this.cfg;
    const cornered = me.x < 260 || me.x > 2940;
    const foeVulnerable = !foe.invulnerable() && foe.state !== 'down' && foe.state !== 'recover';

    // Short opening: feel out the opponent before spending Ki on big attacks.
    if (this.opener < 1.8) {
      if (dist > 150) return 'approach';
      return rng < cfg.aggression ? 'attack' : 'block';
    }
    if (foe.state === 'charge' && dist > 180) {
      if (me.ki >= 35 && rng < cfg.specialChance * 0.8) return me.id === 'goku' ? (dist < 620 ? 'super' : 'dash') : 'super';
      return 'approach';
    }
    if (!foeVulnerable) {
      return me.ki < 70 && rng < 0.7 ? 'charge' : 'approach';
    }
    // Take the fight into the air now and then: lift off and attack from above.
    if (me.onGround && me.ki >= 12 && dist > 150 && rng > 0.84) return 'fly';
    if (me.ki >= COST_ULTIMATE && rng < 0.2 + cfg.aggression * 0.22) {
      return 'ultimate';
    }
    // When there is room, power up all the way to an Ultimate instead of spending at 35.
    if (me.ki >= 66 && me.ki < 99.5) {
      if (dist > 380 && rng < 0.55) return 'charge';
      if (dist > 150 && rng < 0.34) return 'charge';
    }
    if (dist > 380) {
      if (me.ki < 55 && rng < 0.62) return 'charge';
      if (me.ki >= COST_SUPER && rng < cfg.specialChance * 0.5) return me.id === 'goku' && dist > 640 ? 'approach' : 'super';
      if (rng < 0.22) return 'dash';
      if (rng < 0.2) return 'blast';
      if (rng < 0.3) return 'fly';
      return 'approach';
    }
    if (dist > 150) {
      if (me.ki >= COST_SUPER && rng < cfg.specialChance * 0.42) return 'super';
      if (rng < 0.24) return 'dash';
      if (rng < 0.18) return 'blast';
      if (rng < 0.26) return 'fly';
      return 'approach';
    }
    // Close range.
    // Super armor is a great way out of a punch string: spend Ki to power through it.
    if (me.ki >= COST_SUPER && rng < cfg.specialChance * 0.34) return 'super';
    if (cornered && me.onGround && rng < 0.28) return 'fly';
    if (rng < cfg.aggression) return 'attack';
    if (me.ki < 30 && rng < 0.4) return 'retreat';
    if (rng < 0.7) return 'attack';
    return cornered ? 'block' : 'retreat';
  }

  private startDecision(d: Decision, me: Game['fighters'][number], foe: Game['fighters'][number], dist: number) {
    this.decision = d;
    const cfg = this.cfg;
    switch (d) {
      case 'approach':
        this.decisionTime = rand(0.3, 0.75);
        break;
      case 'retreat':
        this.decisionTime = rand(0.28, 0.6);
        break;
      case 'attack':
        this.decisionTime = rand(0.36, 0.8);
        this.punchTimer = 0;
        break;
      case 'block':
        this.decisionTime = rand(0.35, 0.75);
        break;
      case 'charge':
        // A high-Ki fighter commits to a longer power-up to reach a full Ultimate.
        this.decisionTime = (me.ki >= 55 ? rand(1.3, 2.3) : rand(0.5, 1.0)) * (this.difficulty === 'easy' ? 1.1 : 1);
        break;
      case 'blast':
        this.decisionTime = rand(0.3, 0.55);
        this.blast();
        break;
      case 'fly':
        this.decisionTime = rand(0.4, 0.85);
        break;
      case 'wait':
        this.decisionTime = rand(0.2, 0.45);
        break;
      case 'super':
        this.decisionTime = 0.2;
        if (me.ki >= COST_SUPER) this.cmd.super = true;
        break;
      case 'ultimate':
        this.decisionTime = 0.25;
        if (me.ki >= COST_ULTIMATE) this.cmd.ultimate = true;
        break;
      case 'dash':
        this.decisionTime = rand(0.25, 0.5);
        break;
    }
    this.thinkTimer = cfg.think * rand(0.8, 1.25);
  }

  private blast() {
    this.cmd.blast = true;
  }

  update(dt: number, game: Game, aiIdx: number) {
    const me = game.fighters[aiIdx];
    const foe = game.fighters[1 - aiIdx];
    // Edge actions only last one frame.
    this.cmd.punch = false;
    this.cmd.dash = false;
    this.cmd.super = false;
    this.cmd.ultimate = false;
    this.cmd.blast = false;
    this.cmd.left = false;
    this.cmd.right = false;
    this.cmd.up = false;
    this.cmd.down = false;
    this.cmd.block = false;
    this.cmd.charge = false;

    if (game.phase !== 'fight') return;
    if (me.state === 'victory' || me.state === 'defeat' || me.isKO()) return;

    /* ---------- Clash mashing ---------- */
    if (game.clash) {
      this.mashTimer -= dt;
      if (this.mashTimer <= 0) {
        this.cmd.punch = true;
        const rate = this.cfg.mashRate * (game.clash.phase === 'fight' ? 1 : 0);
        this.mashTimer = rate > 0 ? rand(0.84, 1.16) / rate : 1;
      }
      return;
    }

    const dx = foe.x - me.x;
    const dy = foe.y - me.y;
    const dist = Math.abs(dx);
    const toward = dx >= 0 ? 'right' : 'left';
    const away = dx >= 0 ? 'left' : 'right';
    const cfg = this.cfg;
    this.punchTimer -= dt;
    this.thinkTimer -= dt;
    this.decisionTime -= dt;
    this.reactionTimer -= dt;
    this.blockTimer -= dt;
    this.blockCooldown = Math.max(0, this.blockCooldown - dt);
    if (this.opener < 5) this.opener += dt;

    // Continue charging if we are already charging and still safe.
    const safeToCharge = dist > 220 && !foe.isBusy() && foe.state !== 'dash';
    if (me.state === 'charge' && this.decision === 'charge') {
      if (safeToCharge && this.decisionTime > 0 && me.ki < 99) {
        this.cmd.charge = true;
        return;
      }
      this.decisionTime = 0;
    }

    /* ---------- Reactive ultimate clash: answer an opponent Ultimate with our own ---------- */
    const foeUltWindup =
      ((foe.state === 'ultSpiritGather' || foe.state === 'ultFinalStance' || foe.state === 'ultFinalGather') && foe.stateTime < 0.78) ||
      ((foe.state === 'ultSpiritForm' && foe.stateTime < 0.4) || (foe.state === 'ultFinalFire' && foe.stateTime < 0.08));
    if (foeUltWindup && me.ki >= COST_ULTIMATE && foe.stateTime < cfg.reaction + 0.32) {
      if (this.ultCounterTimer < 0) {
        this.ultCounterTimer = cfg.reaction * rand(0.45, 0.9);
      }
      this.ultCounterTimer -= dt;
      if (this.ultCounterTimer <= 0) {
        if (Math.random() <= cfg.ultClashChance) {
          if (!me.isBusy() || me.state === 'charge' || me.state === 'idle' || me.state === 'run') {
            this.cmd.ultimate = true;
            this.ultCounterTimer = -1;
            return;
          }
        } else {
          this.ultCounterTimer = 99;
        }
      }
    } else if (!foeUltWindup) {
      this.ultCounterTimer = -1;
    }

    /* ---------- Reactive dash clash: meet an incoming dash ---------- */
    const foeDashingIn = foe.state === 'dash' && Math.sign(foe.vx) === -Math.sign(dx || 1) && dist > 130 && dist < 900;
    if (foeDashingIn && foe.stateTime < 0.3 && Math.abs(dy) < 110 && me.dashCooldown <= 0.05 && me.ki >= COST_DASH) {
      if (this.dashCounterTimer < 0) this.dashCounterTimer = cfg.reaction * rand(0.3, 0.75);
      this.dashCounterTimer -= dt;
      if (this.dashCounterTimer <= 0) {
        if (Math.random() <= cfg.dashClashChance) {
          if (!me.isBusy() || me.state === 'run' || me.state === 'idle' || me.state === 'land') {
            this.cmd[toward] = true;
            this.cmd.dash = true;
            this.dashCounterTimer = -1;
            return;
          }
        } else {
          this.dashCounterTimer = 99;
        }
      }
    } else if (foe.state !== 'dash') {
      this.dashCounterTimer = -1;
    }

    /* ---------- Defense reaction to attacks, projectiles and beams ---------- */
    const foeAttacking =
      foe.state === 'kiBlast' ||
      foe.state.startsWith('super') ||
      foe.state.startsWith('ult');
    // Only respect a punch that can actually reach; whiffs at range should be punished.
    const foeThreat = (foe.state === 'punch' && dist < 112 && Math.abs(dy) < 95) || (foeAttacking && dist < 190);
    const projectileNear = game.projectiles.some((p) => {
      if (p.owner === aiIdx) return false;
      const pd = Math.abs(p.x - me.x);
      const towardMe = Math.sign(p.vx) === Math.sign(me.x - p.x || 1);
      return towardMe && pd < 260 && Math.abs(p.y - (me.y - 90)) < 110;
    });
    const beamThreat = game.beams.some((b) => {
      if (b.owner === aiIdx) return false;
      const near = Math.abs(me.y - foe.y) < 110 && (me.x - foe.x) * foe.dir > 0 && Math.abs(me.x - foe.x) < 900;
      return near;
    });
    let wantBlock = false;
    if ((foeThreat || projectileNear || beamThreat) && me.onGround && this.blockCooldown <= 0 && this.blockTimer <= 0) {
      if (this.reactionTimer <= 0) {
        this.reactionTimer = cfg.reaction * rand(0.7, 1.2);
        const prob = projectileNear ? cfg.blockProb * 0.9 : foeThreat ? cfg.blockProb : cfg.blockProb * 0.85;
        if (Math.random() < prob) {
          // Short guards: enough to absorb a string, then the AI punches back.
          this.blockTimer = foeThreat && !projectileNear ? rand(0.2, 0.34) : rand(0.3, 0.55);
          this.counterAfterBlock = true;
        }
      }
    }
    // Keep the guard up while a punch string is still coming in; drop it as soon as the attacker stops.
    if (this.blockTimer > 0 && foe.state === 'punch' && dist < 92) {
      this.blockTimer = Math.max(this.blockTimer, 0.09);
    }
    if (this.blockTimer > 0) wantBlock = true;
    else if (this.counterAfterBlock) {
      this.counterAfterBlock = false;
      this.blockCooldown = rand(0.1, 0.24);
      this.decision = dist < 190 && Math.abs(dy) < 100 ? 'attack' : 'approach';
      this.decisionTime = rand(0.4, 0.65);
      this.thinkTimer = rand(0.35, 0.55);
    }
    if (wantBlock) {
      this.cmd.block = true;
      return;
    }

    /* ---------- Busy: keep punching through a combo when possible ---------- */
    if (me.isBusy()) {
      if (me.state === 'punch' && me.comboTimer > 0.02 && dist < 155 && Math.abs(dy) < 100 && this.punchTimer <= 0) {
        if (Math.random() < cfg.comboChance * 0.55) {
          this.cmd.punch = true;
          this.punchTimer = rand(0.09, 0.15);
        }
      }
      return;
    }

    /* ---------- Fresh decision ---------- */
    if (this.thinkTimer <= 0 || this.decisionTime <= 0) {
      // Combo continuation right after our own punch ends.
      if (me.state === 'idle' && me.comboTimer > 0.02 && dist < 150 && Math.abs(dy) < 100 && Math.random() < cfg.comboChance) {
        this.cmd.punch = true;
        this.thinkTimer = rand(0.07, 0.13);
        return;
      }
      const d = this.choose(me, foe, dist, dy, Math.random());
      this.startDecision(d, me, foe, dist);
    }

    /* ---------- Execute current decision ---------- */
    const d = this.decision;
    const verticalAssist = (allowUp: boolean) => {
      if (Math.abs(dy) > 48) {
        if (dy < -22) {
          // Foe is above.
          if (allowUp) this.cmd.up = true;
        } else if (dy > 22 && me.y < GROUND_Y - 30) {
          this.cmd.down = true;
        }
      }
    };

    switch (d) {
      case 'approach': {
        this.cmd[toward] = true;
        verticalAssist(true);
        break;
      }
      case 'retreat': {
        this.cmd[away] = true;
        if (me.x < 230 || me.x > 2970) this.cmd.up = true;
        break;
      }
      case 'fly': {
        // Lift off and hold a flight lane above the opponent, then dive or chase.
        const lane = clamp(foe.y - 105, 120, GROUND_Y - 85);
        if (me.onGround) this.cmd.up = true;
        else if (me.y > lane + 14) this.cmd.up = true;
        else if (me.y < lane - 26) this.cmd.down = true;
        if (dist > 140) this.cmd[toward] = true;
        if (Math.abs(dy) > 130 && me.y > foe.y) this.cmd.down = true;
        break;
      }
      case 'attack': {
        if (Math.abs(dy) > 85) {
          verticalAssist(true);
        }
        if (dist > 88) {
          this.cmd[toward] = true;
        } else if (dist < 62) {
          this.cmd[away] = true;
        }
        if (dist < 92 && Math.abs(dy) < 100 && this.punchTimer <= 0) {
          this.cmd.punch = true;
          this.punchTimer = rand(0.11, 0.16);
        }
        break;
      }
      case 'charge': {
        if (me.ki < 98) {
          this.cmd.charge = true;
          if (dist < 260) {
            // Cancel and defend if the opponent closes in.
            this.decisionTime = 0;
            this.cmd.block = cfg.defense > 0.5;
          }
        } else {
          this.decisionTime = 0;
        }
        break;
      }
      case 'blast': {
        verticalAssist(true);
        if (this.punchTimer <= 0) {
          this.cmd.blast = true;
          this.punchTimer = rand(0.42, 0.62);
        }
        this.decisionTime -= 0.0;
        break;
      }
      case 'dash': {
        if (me.dashCooldown <= 0) {
          this.cmd[toward] = true;
          verticalAssist(false);
          this.cmd.dash = true;
          this.decisionTime = 0;
        } else {
          this.cmd[toward] = true;
        }
        break;
      }
      case 'wait':
      case 'block':
      default:
        break;
    }
  }
}
