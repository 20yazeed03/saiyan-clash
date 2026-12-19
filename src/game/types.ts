export type FighterId = 'goku' | 'vegeta';

export type FighterState =
  | 'idle' | 'run' | 'jump' | 'fall' | 'fly' | 'land' | 'dash' | 'punch' | 'block' | 'charge' | 'kiBlast' | 'hurt' | 'launched' | 'down' | 'recover'
  | 'superKaiokenCharge' | 'superKaiokenDash' | 'superKaiokenStrike' | 'superKaiokenRecover'
  | 'superGalickCharge' | 'superGalickFire' | 'superGalickRecover'
  | 'ultSpiritGather' | 'ultSpiritForm' | 'ultSpiritLaunch' | 'ultSpiritRecover'
  | 'ultFinalStance' | 'ultFinalGather' | 'ultFinalFire' | 'ultFinalRecover'
  | 'clash' | 'victory' | 'defeat';

export type Expression = 'neutral' | 'angry' | 'shout' | 'smirk' | 'hurt' | 'closed' | 'grin';

export interface Pose {
  hipX: number; hipY: number; torso: number; head: number;
  armBackUpper: number; armBackFore: number; armFrontUpper: number; armFrontFore: number;
  legBackThigh: number; legBackShin: number; legFrontThigh: number; legFrontShin: number;
  chestLift: number; expression: Expression; handFrontOpen: number; handBackOpen: number; glow: number;
}

export type ClashKind = 'dash' | 'ultimate';

export interface ClashState {
  kind: ClashKind; centerX: number; centerY: number; timeLeft: number; total: number;
  presses: [number, number]; winner: number | null; phase: 'fight' | 'finish' | 'done';
  phaseTime: number; finishSide: number | null; punchAnim: [number, number]; lastPressAt: [number, number]; hitApplied: boolean;
}

export interface Projectile {
  kind: 'ki' | 'spirit'; owner: number; x: number; y: number; vx: number; vy: number; radius: number;
  life: number; maxLife: number; damage: number; age: number; hit: boolean; color: string; targetY: number;
}

export interface Beam { kind: 'galick' | 'final'; owner: number; age: number; duration: number; hitDone: boolean; hitCooldown: number; color: string; }

export interface HudState { hp: [number, number]; ki: [number, number]; timer: number; state: [FighterState, FighterState]; clash: ClashState | null; combo: [number, number]; charging: [boolean, boolean]; }

export interface MatchResult { winner: number; reason: 'ko' | 'time' | 'double-ko'; stats: { maxCombo: [number, number]; damage: [number, number]; clashesWon: [number, number]; time: number; }; }
