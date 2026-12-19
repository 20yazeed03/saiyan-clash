import type { FighterId, FighterState, MoveState } from './types';
import { clamp } from './constants';

export function createFighter(id: FighterId, x: number, dir: 1 | -1): FighterState {
  return {
    id, x, y: 470, vx: 0, vy: 0, dir, onGround: true, state: 'idle', stateT: 0,
    combo: 0, comboTimer: 0, hp: 100, ki: 55, guard: false, hitStun: 0,
    invuln: 0, superArmor: 0, lastHitBlocked: false, damageDealt: 0,
    maxCombo: 0, clashesWon: 0, dashCd: 0, blastCd: 0, aura: 0,
    flyMeter: 0, facingLock: 0,
  };
}

export function resetFighter(f: FighterState, x: number, dir: 1 | -1, ki = 55) {
  f.x = x; f.y = 470; f.vx = 0; f.vy = 0; f.dir = dir; f.onGround = true;
  f.state = 'idle'; f.stateT = 0; f.combo = 0; f.comboTimer = 0;
  f.hp = 100; f.ki = ki; f.guard = false; f.hitStun = 0;
  f.invuln = 0; f.superArmor = 0; f.lastHitBlocked = false;
  f.damageDealt = 0; f.maxCombo = 0; f.dashCd = 0; f.blastCd = 0;
  f.aura = 0; f.flyMeter = 0; f.facingLock = 0;
}

export function isAttacking(s: MoveState) {
  return s === 'punch1' || s === 'punch2' || s === 'punch3' || s === 'punch4' || s === 'super' || s === 'ultimate' || s === 'dash';
}

export function canAct(f: FighterState) {
  return f.hitStun <= 0 && f.state !== 'ko' && f.state !== 'victory' && f.state !== 'clash';
}

export function applyGravity(f: FighterState, dt: number) {
  if (!f.onGround) { f.vy += 2100 * dt; if (f.vy > 1200) f.vy = 1200; }
  f.y += f.vy * dt;
  if (f.y >= 470) { f.y = 470; f.vy = 0; f.onGround = true; }
}
