export type Vec2 = { x: number; y: number };

export type FighterId = 0 | 1;
export type Action =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'punch'
  | 'dash'
  | 'block'
  | 'blast'
  | 'charge'
  | 'super'
  | 'ultimate';

export type MoveState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'fly'
  | 'dash'
  | 'punch1'
  | 'punch2'
  | 'punch3'
  | 'punch4'
  | 'block'
  | 'hit'
  | 'launch'
  | 'ko'
  | 'victory'
  | 'charge'
  | 'super'
  | 'ultimate'
  | 'clash';

export type ClashKind = 'dash' | 'ultimate';
export type ClashPhase = 'intro' | 'fight' | 'finish' | 'outro';

export interface ClashState {
  kind: ClashKind;
  phase: ClashPhase;
  timeLeft: number;
  duration: number;
  presses: [number, number];
  winner: FighterId | -1;
  fightersLocked: boolean;
}

export interface HudState {
  hp: [number, number];
  ki: [number, number];
  timer: number;
  combo: [number, number];
  charging: [boolean, boolean];
  clash: ClashState | null;
}

export interface MatchResult {
  winner: FighterId | -1;
  reason: 'ko' | 'time' | 'doubleko';
  stats: {
    damage: [number, number];
    maxCombo: [number, number];
    clashesWon: [number, number];
    time: number;
  };
}

export interface Callout { text: string; key: number; }

export interface FighterState {
  id: FighterId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: 1 | -1;
  onGround: boolean;
  state: MoveState;
  stateT: number;
  combo: number;
  comboTimer: number;
  hp: number;
  ki: number;
  guard: boolean;
  hitStun: number;
  invuln: number;
  superArmor: number;
  lastHitBlocked: boolean;
  damageDealt: number;
  maxCombo: number;
  clashesWon: number;
  dashCd: number;
  blastCd: number;
  aura: number;
  flyMeter: number;
  facingLock: number;
}
