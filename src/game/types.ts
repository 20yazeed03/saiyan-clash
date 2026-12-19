import type { FighterId } from './types';
import type { Expression, Pose } from './types';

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
  | 'charge'
  | 'superKaiokenRecover'
  | 'fall'
  | 'superGalickCharge'
  | 'superGalickFire'
  | 'finalStance'
  | 'finalGather'
  | 'finalFire'
  | 'ultSpiritGather'
  | 'ultFracture'
  | 'ultFinalStance'
  | 'ultFinalGather'
  | 'ultFinalFire'
  | 'clash'
  | 'victory'
  | 'defeat';

export interface Pose {
  torso: number;
  head: number;
  hipY: number;
  hipX: number;
  legFrontThigh: number;
  legFrontShin: number;
  legBackThigh: number;
  legBackShin: number;
  armFrontUpper: number;
  armFrontFore: number;
  armBackUpper: number;
  armBackFore: number;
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
