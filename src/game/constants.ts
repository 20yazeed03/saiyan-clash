export const GRAVITY = 2100;
export const GROUND_Y = 470;
export const WORLD_LEFT = 190;
export const WORLD_RIGHT = 3010;
export const FIGHTER_RADIUS = 46;
export const WALK_SPEED = 360;
export const RUN_SPEED = 520;
export const JUMP_VEL = -820;
export const FLY_VEL = -520;
export const DASH_SPEED = 1180;
export const DASH_DUR = 0.22;
export const DASH_COST = 8;
export const DASH_CD = 0.8;
export const PUNCH_RANGE = 108;
export const PUNCH_DMG = [5, 6, 7, 10];
export const PUNCH_KB = [80, 95, 120, 460];
export const PUNCH_STARTUP = [0.05, 0.06, 0.07, 0.09];
export const PUNCH_ACTIVE = [0.09, 0.1, 0.11, 0.13];
export const PUNCH_RECOVERY = [0.12, 0.13, 0.14, 0.22];
export const COMBO_WINDOW = 0.32;
export const COMBO_STEP = 26;
export const GUARD_CHIP = 0.12;
export const GUARD_REDUCTION = 0.75;
export const GUARD_PUSH = 15;
export const BLAST_COST = 10;
export const BLAST_SPEED = 900;
export const BLAST_DMG = 7.5;
export const BLAST_CD = 0.4;
export const SUPER_COST = 35;
export const ULT_COST = 100;
export const KI_REGEN = 3;
export const KI_CHARGE_RATE = 30;
export const MATCH_TIME = 90;
export const CLASH_DURATION = 5.0;
export const CLASH_DASH_WINDOW = 0.3;
export const CLASH_ULT_WINDOW = 0.65;
export const CLASH_MIN_DIST = 40;
export const CLASH_MAX_DIST = 980;
export const HITSTOP_LIGHT = 0.05;
export const HITSTOP_HEAVY = 0.12;
export const SCREENSHAKE_LIGHT = 4;
export const SCREENSHAKE_HEAVY = 12;
export const INTRO_DUR = 1.7;
export const KO_DUR = 2.4;
export const RESULT_DELAY = 0.45;

export type AIDifficulty = 'easy' | 'normal' | 'hard';

export function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}
export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
export function sign(x: number) {
  return x > 0 ? 1 : x < 0 ? -1 : 0;
}
