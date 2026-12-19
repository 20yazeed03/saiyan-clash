import type { AIDifficulty, FighterState } from './types';
import { clamp } from './constants';

export class AIController {
  difficulty: AIDifficulty = 'normal';
  reaction = 0.13;
  guardTimer = 0;
  blockCooldown = 0;
  openerDelay = 1.8;
  openerT = 0;
  wantSuper = false;
  wantUlt = false;

  constructor(diff: AIDifficulty) { this.setDifficulty(diff); }

  setDifficulty(d: AIDifficulty) {
    this.difficulty = d;
    this.reaction = d === 'easy' ? 0.24 : d === 'hard' ? 0.07 : 0.13;
    this.openerDelay = 1.8;
  }

  update(f: FighterState, foe: FighterState, dt: number) {
    this.openerT += dt;
    if (this.openerT < this.openerDelay) return;
    if (this.blockCooldown > 0) this.blockCooldown -= dt;
    if (this.guardTimer > 0) { this.guardTimer -= dt; f.guard = true; }
    else f.guard = false;

    const dx = foe.x - f.x;
    const dist = Math.abs(dx);
    if (dist > 112) { f.vx = Math.sign(dx) * 300; }
    else if (dist < 60) { f.vx = -Math.sign(dx) * 200; }
    else { f.vx = 0; }

    // Guard vs punch threat
    if (dist < 112 && foe.state.startsWith('punch') && this.blockCooldown <= 0) {
      this.guardTimer = 0.25;
      this.blockCooldown = 0.6;
    }
    // extend guard while punch close
    if (f.guard && dist < 92 && foe.state.startsWith('punch')) { this.guardTimer = Math.max(this.guardTimer, 0.12); }

    // Ki charging when far/high ki
    if (dist > 260 && f.ki < 90) { f.state = 'charge'; }

    // Super use when close and enough ki
    this.wantSuper = dist < 160 && f.ki >= 35 && Math.random() < 0.02;
    this.wantUlt = dist < 200 && f.ki >= 100 && Math.random() < 0.01;
  }

  shouldDash(foe: FighterState, f: FighterState) { return Math.abs(foe.x - f.x) > 200 && Math.abs(foe.x - f.x) < 700; }
  shouldFly() { return false; }
  mashPresses() { return this.difficulty === 'hard' ? 42 : this.difficulty === 'normal' ? 30 : 18; }
}
