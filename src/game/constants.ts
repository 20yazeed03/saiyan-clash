// Core constants shared by every system. The game uses a fixed logical height of 540 units;
// width follows the real screen aspect ratio so every phone gets an edge-to-edge arena.
export const LOGICAL_H = 540;
export const DEFAULT_VIEW_W = 960;

export const GROUND_Y = 425;
export const WORLD_MIN = 190;
export const WORLD_MAX = 3010;
export const SKY_MIN_Y = 76;

export const GRAVITY = 1550;
export const MAX_FALL_SPEED = 760;
export const GROUND_ACCEL = 3200;
export const GROUND_DECEL = 3800;
export const GROUND_MAX_SPEED = 345;
export const AIR_ACCEL = 1550;
export const AIR_MAX_SPEED = 365;
export const FLY_UP_ACCEL = 2600;
export const FLY_UP_MAX = 260;
export const FLY_DOWN_ACCEL = 2200;
export const FLY_DOWN_MAX = 310;

export const MAX_HP = 100;
export const MAX_KI = 100;
export const KI_REGEN = 1.4;
export const KI_CHARGE_RATE = 30;
export const COST_KI_BLAST = 10;
export const COST_DASH = 8;
export const COST_SUPER = 35;
export const COST_ULTIMATE = 100;

export const MATCH_TIME = 90;
export const CLASH_TIME = 5;
export const DASH_CLASH_WINDOW = 0.3;
export const ULT_CLASH_WINDOW = 0.65;

export const ACTIONS = [
  'left',
  'right',
  'up',
  'down',
  'punch',
  'dash',
  'block',
  'super',
  'ultimate',
  'charge',
  'blast',
] as const;

export type Action = (typeof ACTIONS)[number];

export const ACTION_LABELS: Record<Action, string> = {
  left: 'Move left',
  right: 'Move right',
  up: 'Fly up',
  down: 'Fly down',
  punch: 'Punch',
  dash: 'Dash',
  block: 'Guard',
  super: 'Super attack',
  ultimate: 'Ultimate attack',
  charge: 'Charge Ki',
  blast: 'Ki blast',
};

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const damp = (a: number, b: number, rate: number, dt: number) =>
  a + (b - a) * (1 - Math.exp(-rate * dt));
export const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
export const randInt = (lo: number, hi: number) => Math.floor(rand(lo, hi + 1));
export const sign = (v: number) => (v < 0 ? -1 : 1);
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeIn = (t: number) => Math.pow(clamp(t, 0, 1), 3);
export const easeInOut = (t: number) => {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const easeOutBack = (t: number) => {
  const x = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
export const dist = (ax: number, ay: number, bx: number, by: number) =>
  Math.hypot(ax - bx, ay - by);
