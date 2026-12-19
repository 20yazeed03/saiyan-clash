export type FighterId = 'goku' | 'vegeta';

export type FighterState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'fly'
  | 'land'
  | 'dash'
  | 'attack'
  | 'punch'
  | 'block'
  | 'charge'
  | 'kiBlast'
  | 'hurt'
  | 'launched'
  | 'down'
  | 'recover'
  | 'superKaiokenCharge'
  | 'superKaiokenStrike'
  | 'superKaiokenDash'
  | 'superKaiokenRecover'
  | 'superGalickCharge'
  | 'superGalickFire'
  | 'superGalickRecover'
  | 'finalStance'
  | 'finalGather'
  | 'finalFire'
  | 'ultSpiritGather'
  | 'ultSpiritForm'
  | 'ultSpiritLaunch'
  | 'ultSpiritRecover'
  | 'ultFracture'
  | 'ultFinalStance'
  | 'ultFinalGather'
  | 'ultFinalFire'
  | 'ultFinalRecover'
  | 'clash'
  | 'victory'
  | 'defeat';

export interface Pose {
  torso: number;
  head: number;
  /** Extra spine bend of the chest above the waist (radians). */
  chest: number;
  hipY: number;
  hipX: number;
  legFrontThigh: number;
  legFrontShin: number;
  legBackThigh: number;
  legBackShin: number;
  /** Ankle flex in degrees. Negative points the toes down. */
  footFront: number;
  footBack: number;
  armFrontUpper: number;
  armFrontFore: number;
  armBackUpper: number;
  armBackFore: number;
  /** Shoulder roll in degrees. */
  shoulderFront: number;
  shoulderBack: number;
  expression: Expression;
  glow: number;
  handFrontOpen: number;
  handBackOpen: number;
  chestLift: number;
}

export type Expression =
  | 'neutral'
  | 'stoic'
  | 'squint'
  | 'grin'
  | 'closed'
  | 'angry'
  | 'furious'
  | 'happy'
  | 'smirk'
  | 'shout'
  | 'hurt';

export interface FighterStateVisual {
  pose: Pose;
  glow: number;
  expression: Expression;
}

export interface Projectile {
  kind: 'ki' | 'spirit';
  owner: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  damage: number;
  age: number;
  hit: boolean;
  color: string;
  targetY: number;
}

export interface Beam {
  kind: 'galick' | 'final';
  owner: number;
  age: number;
  duration: number;
  hitDone: boolean;
  hitCooldown: number;
  color: string;
}

export interface ClashState {
  kind: 'dash' | 'ultimate';
  centerX: number;
  centerY: number;
  timeLeft: number;
  total: number;
  presses: [number, number];
  winner: number | null;
  phase: 'fight' | 'finish';
  phaseTime: number;
  finishSide: number | null;
  punchAnim: [number, number];
  lastPressAt: [number, number];
  hitApplied: boolean;
}

export interface HudState {
  hp: [number, number];
  ki: [number, number];
  timer: number;
  state: [FighterState, FighterState];
  clash: ClashState | null;
  combo: [number, number];
  charging: [boolean, boolean];
}

export interface MatchResult {
  winner: number;
  reason: 'ko' | 'time' | 'double-ko';
  stats: {
    maxCombo: [number, number];
    damage: [number, number];
    clashesWon: [number, number];
    time: number;
  };
}
