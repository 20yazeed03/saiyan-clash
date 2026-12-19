import { GROUND_MAX_SPEED, clamp, easeOut, easeInOut, lerp } from './constants';
import { makePose } from './character';
import type { FighterId, FighterState, Pose } from './types';

export const COMBO_DURATIONS = [0.255, 0.29, 0.31, 0.36];
export const COMBO_NAMES = ['Jab', 'Cross', 'Hook', 'Uppercut'];

export interface PoseContext {
  id: FighterId;
  state: FighterState;
  stateTime: number;
  animTime: number;
  onGround: boolean;
  vx: number;
  vy: number;
  attackIndex: number;
  attackDuration: number;
  flyKind: 'up' | 'down' | 'forward' | 'hover';
  down: boolean;
}

const R = (deg: number) => (deg * Math.PI) / 180;
const cosd = (deg: number) => Math.cos(R(deg)) * 43;

/** Returns the hip height that keeps the lowest foot exactly on the ground. */
function hipFor(tf: number, sf: number, tb: number, sb: number, extra = 0): number {
  const hf = cosd(tf) + cosd(sf);
  const hb = cosd(tb) + cosd(sb);
  return -Math.max(hf, hb) - extra;
}

function grounded(
  tf: number,
  sf: number,
  tb: number,
  sb: number,
  partial: Partial<Pose> = {},
  extra = 0
): Pose {
  return makePose({
    legFrontThigh: tf,
    legFrontShin: sf,
    legBackThigh: tb,
    legBackShin: sb,
    hipY: hipFor(tf, sf, tb, sb, extra),
    ...partial,
  });
}

/* ------------------------------------------------------------------ */
/*  Core stances                                                       */
/* ------------------------------------------------------------------ */

function idlePose(id: FighterId, t: number): Pose {
  const b = Math.sin(t * 3.1);
  if (id === 'goku') {
    return grounded(30 + b * 2, -20 - b * 2, -30 - b * 2, 19 + b * 2, {
      torso: 0.14 + b * 0.02,
      head: -0.07 + b * 0.015,
      armFrontUpper: 57 + b * 4,
      armFrontFore: 132 + b * 4,
      armBackUpper: 8 - b * 3,
      armBackFore: 76 - b * 3,
      expression: 'neutral',
    });
  }
  return grounded(26 + b * 1.6, -17 - b * 1.6, -28 - b * 1.6, 18 + b * 1.6, {
    torso: 0.05 + b * 0.015,
    head: -0.04,
    armFrontUpper: 43 + b * 3,
    armFrontFore: 120 + b * 3,
    armBackUpper: -2 - b * 2,
    armBackFore: 68 - b * 2,
    expression: 'smirk',
  });
}

const smoothstep = (a: number, b: number, x: number): number => {
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

/**
 * Flying-lunge glide ("hover drive"): the forward-move system for both Saiyans.
 *
 * This is not a walk cycle. The fighter never steps and never alternates the
 * legs like a runner. Instead the body tips forward into a low flying lunge:
 * the leading knee drives up and forward with the shin hanging down, the rear
 * leg stretches far back with a pointed toe that skims just above the floor,
 * the front arm hangs low with a clenched fist and the rear arm pumps back
 * behind the hip. `grounded()` keeps the lowest foot a fixed clearance above
 * the floor, so the feet skim over the ground without ever touching it.
 *
 * Layers of motion, all scaled by forward speed:
 *  - `drive`  eases the skeleton from an upright hover into the full lunge
 *             shape as speed builds (lean-in and settle-out).
 *  - `surge`  is the slow primary stroke: the hips lead, the torso opens and
 *             closes, and the legs and arms sweep with a phase lag behind.
 *  - `lift`   is a double-frequency hover-cushion bob.
 *  - `sway`   rolls the chest and shoulders from side to side (the shoulders
 *             counter-rotate so the leading shoulder leads the glide).
 *  - `kick` / `pulse` is a small flutter on the legs and pointed toes only;
 *             it reads as wind drag in a flight pose, not as a stride.
 */
function runPose(id: FighterId, t: number, vx: number): Pose {
  const speedK = clamp(Math.abs(vx) / GROUND_MAX_SPEED, 0, 1);
  const drive = smoothstep(0.04, 0.78, speedK);
  const amp = 0.45 + 0.55 * drive;

  if (id === 'goku') {
    // Goku -- "wind glide". A deep flying lunge: torso tipped well forward,
    // the leading knee driven up and forward with the shin hanging down, the
    // rear leg stretched long behind with a pointed toe skimming the floor,
    // the front arm hanging low with a fist and the rear arm swept back past
    // the hip. One slow, flowing stroke carries the body: hips lead, chest
    // and head follow.
    const ph = t * (4.6 + 2.0 * speedK);
    const surge = Math.sin(ph);
    const lift = Math.sin(ph * 2 + 0.55);
    const sway = Math.sin(ph - 0.85);
    const kick = Math.sin(ph + 2.05);

    const thighF = 26 + 32 * drive + surge * 3.5 * amp + kick * 2.5 * amp;
    const shinF = -12 - 36 * drive - surge * 4.5 * amp - kick * 3 * amp;
    const thighB = -18 - 30 * drive - surge * 2.5 * amp - kick * 2.5 * amp;
    const shinB = -14 - 20 * drive + surge * 2.5 * amp + kick * 3 * amp;

    return grounded(thighF, shinF, thighB, shinB, {
      hipX: 2 + surge * 2.2 * amp,
      torso: 0.06 + 0.8 * drive - surge * 0.035 * amp,
      chest: 0.02 + 0.06 * drive + sway * 0.04 * amp,
      head: -0.07 - 0.76 * drive + surge * 0.03 * amp - sway * 0.025 * amp,
      shoulderFront: 4 + sway * 4 * amp,
      shoulderBack: -4 - sway * 4 * amp,
      footFront: -10 - 30 * drive - kick * 5 * amp,
      footBack: -20 - 36 * drive + kick * 6 * amp,
      armFrontUpper: 44 - 28 * drive + surge * 5 * amp + sway * 2.5 * amp,
      armFrontFore: 118 - 96 * drive - surge * 6 * amp - sway * 3 * amp,
      handFrontOpen: 0,
      armBackUpper: 18 - 56 * drive - sway * 4 * amp - surge * 4 * amp,
      armBackFore: 95 - 128 * drive + sway * 5 * amp + surge * 4 * amp,
      handBackOpen: 0,
      expression: 'angry',
      glow: 0.34 + 0.12 * drive,
    }, 10 + 8 * drive + lift * 2.4 * amp + surge * 1.0 * amp);
  }

  // Vegeta -- "royal cruise". The same flying lunge with a prouder, tighter
  // attitude: torso a little more upright, chin up and chest out, the leading
  // knee not as high, the rear leg a touch more bent, and both fists held
  // close to the body. Motion is crisp: a quick hover pulse, small bob and a
  // composed shoulder roll.
  const ph = t * (5.2 + 2.2 * speedK);
  const surge = Math.sin(ph);
  const lift = Math.sin(ph * 2 + 0.9);
  const sway = Math.sin(ph - 0.8);
  const pulse = Math.sin(ph + 1.7);

  const thighF = 26 + 26 * drive + surge * 2 * amp + pulse * 2 * amp;
  const shinF = -12 - 34 * drive - surge * 2.5 * amp - pulse * 2.5 * amp;
  const thighB = -18 - 28 * drive - surge * 1.8 * amp - pulse * 2 * amp;
  const shinB = -14 - 22 * drive + surge * 2 * amp + pulse * 2.5 * amp;

  return grounded(thighF, shinF, thighB, shinB, {
    hipX: 2 + surge * 1.2 * amp,
    torso: 0.06 + 0.68 * drive + surge * 0.018 * amp,
    chest: 0.01 - 0.09 * drive + sway * 0.03 * amp,
    head: -0.05 - 0.62 * drive - surge * 0.018 * amp + sway * 0.02 * amp,
    shoulderFront: 4 + sway * 2.6 * amp,
    shoulderBack: -4 - sway * 2.6 * amp,
    footFront: -10 - 26 * drive - pulse * 3 * amp,
    footBack: -20 - 32 * drive + pulse * 4 * amp,
    armFrontUpper: 44 - 22 * drive - surge * 3.5 * amp - sway * 2.5 * amp,
    armFrontFore: 118 - 90 * drive + surge * 4 * amp + sway * 3 * amp,
    handFrontOpen: 0,
    armBackUpper: 18 - 52 * drive - surge * 3.5 * amp + sway * 2.5 * amp,
    armBackFore: 95 - 122 * drive + surge * 4 * amp - sway * 3 * amp,
    handBackOpen: 0,
    expression: 'smirk',
    glow: 0.36 + 0.12 * drive,
  }, 10 + 7 * drive + lift * 1.6 * amp + surge * 0.7 * amp);
}

function airBase(partial: Partial<Pose>): Pose {
  return makePose({
    hipY: -94,
    torso: 0.1,
    head: -0.12,
    legFrontThigh: 32,
    legFrontShin: -28,
    legBackThigh: -28,
    legBackShin: -48,
    armFrontUpper: 128,
    armFrontFore: 150,
    armBackUpper: -58,
    armBackFore: -82,
    expression: 'angry',
    ...partial,
  });
}

function jumpPose(): Pose {
  return airBase({
    torso: 0.14,
    armFrontUpper: 148,
    armFrontFore: 168,
    armBackUpper: -62,
    armBackFore: -88,
    legFrontThigh: 58,
    legFrontShin: -52,
    legBackThigh: -16,
    legBackShin: -88,
  });
}

function fallPose(t: number): Pose {
  const w = Math.sin(t * 9) * 5;
  return airBase({
    torso: 0.04,
    head: 0.05,
    legFrontThigh: 26 + w,
    legFrontShin: -8 + w,
    legBackThigh: -30 - w,
    legBackShin: 24 - w,
    armFrontUpper: 118 + w,
    armFrontFore: 78 + w,
    armBackUpper: -112 - w,
    armBackFore: -72,
    expression: 'angry',
  });
}

function flyPose(kind: PoseContext['flyKind'], t: number): Pose {
  const w = Math.sin(t * 8) * 4;
  if (kind === 'up') {
    return airBase({
      torso: 0.14 + Math.sin(t * 10) * 0.02,
      head: -0.2,
      legFrontThigh: 24 + w,
      legFrontShin: -36,
      legBackThigh: -30 - w,
      legBackShin: -62,
      armFrontUpper: 164,
      armFrontFore: 174,
      armBackUpper: -56,
      armBackFore: -30,
      expression: 'angry',
    });
  }
  if (kind === 'down') {
    return airBase({
      torso: 0.42,
      head: -0.3,
      legFrontThigh: 16,
      legFrontShin: 6,
      legBackThigh: -22 - w,
      legBackShin: -18,
      armFrontUpper: 152,
      armFrontFore: 146,
      armBackUpper: -90,
      armBackFore: -64,
      expression: 'angry',
    });
  }
  if (kind === 'forward') {
    return makePose({
      hipX: 0,
      hipY: -102 + w * 0.4,
      torso: 1.02,
      head: -0.82,
      legFrontThigh: -52 + w,
      legFrontShin: -28,
      legBackThigh: -70 - w,
      legBackShin: -46,
      armFrontUpper: 96,
      armFrontFore: 94,
      armBackUpper: -80,
      armBackFore: -56,
      expression: 'angry',
      handFrontOpen: 0,
      handBackOpen: 0,
      glow: 0.45,
      chestLift: 0,
    });
  }
  return airBase({
    torso: 0.22,
    head: -0.1,
    legFrontThigh: 38 + w,
    legFrontShin: -34,
    legBackThigh: -36 - w,
    legBackShin: 24,
    armFrontUpper: 58 + w,
    armFrontFore: 118 - w,
    armBackUpper: 22,
    armBackFore: 96,
    expression: 'angry',
    glow: 0.3,
  });
}

function landPose(t: number): Pose {
  const k = Math.sin(clamp(t / 0.16, 0, 1) * Math.PI);
  const depth = 1 - k * 0.35;
  return grounded(44 * depth, -58 * depth, -36 * depth, 46 * depth, {
    torso: 0.36 - 0.12 * k,
    head: -0.15,
    armFrontUpper: 42,
    armFrontFore: 74,
    armBackUpper: -34,
    armBackFore: -54,
    expression: 'angry',
    glow: 0.1,
  });
}

export function dashPose(): Pose {
  // Low horizontal rush: the body pitches forward but the feet stay just
  // above the ground instead of lifting into the air.
  return makePose({
    hipX: -4,
    hipY: -86,
    torso: 0.95,
    head: -0.78,
    legFrontThigh: -40,
    legFrontShin: -24,
    legBackThigh: -52,
    legBackShin: -36,
    armFrontUpper: 98,
    armFrontFore: 95,
    armBackUpper: -86,
    armBackFore: -60,
    expression: 'angry',
    handFrontOpen: 0,
    handBackOpen: 0,
    glow: 0.8,
    chestLift: 0,
  });
}

function blockPose(t: number): Pose {
  const b = Math.sin(t * 26) * 0.02;
  return grounded(36, -44, -32, 38, {
    torso: 0.24 + b,
    head: 0.1,
    armFrontUpper: 68,
    armFrontFore: 150,
    armBackUpper: 54,
    armBackFore: 142,
    expression: 'angry',
    glow: 0.5,
  });
}

function chargePose(id: FighterId, t: number): Pose {
  const vib = Math.sin(t * 46) * 2.2;
  const p = grounded(46, -36, -46, 32, {
    torso: 0.26 + vib * 0.004,
    head: -0.16,
    armFrontUpper: 16 + vib,
    armFrontFore: 148 + vib,
    armBackUpper: -16 - vib,
    armBackFore: 144 - vib,
    expression: 'shout',
    glow: 1,
  });
  p.hipX = vib * 0.4;
  if (id === 'vegeta') {
    p.torso = 0.14 + vib * 0.004;
    p.armFrontUpper = 10 + vib;
    p.armFrontFore = 138 + vib;
    p.armBackUpper = -12 - vib;
    p.armBackFore = 136 - vib;
  }
  return p;
}

/* ------------------------------------------------------------------ */
/*  Punch combo                                                        */
/* ------------------------------------------------------------------ */

function attackPhase(p: number, id: FighterId, idx: number, onGround: boolean): Pose {
  // p: normalised 0..1 over the whole attack.
  const ext = easeOut(clamp((p - 0.16) / 0.2, 0, 1));
  const ret = easeInOut(clamp((p - 0.6) / 0.4, 0, 1));
  const k = ext * (1 - ret);
  const cock = Math.sin(clamp(p / 0.25, 0, 1) * Math.PI) * (1 - ext) * 0.4;

  const base = idlePose(id, 0);
  let pose: Pose;

  if (idx === 0) {
    // Jab: quick lead straight.
    pose = grounded(30 + 8 * k, -18 - 4 * k, -28 - 6 * k, 20 + 2 * k, {
      torso: 0.16 + 0.16 * k,
      head: -0.1 - 0.04 * k,
      armFrontUpper: lerp(lerp(52, 64, cock), 90, k),
      armFrontFore: lerp(122, 90, k),
      armBackUpper: lerp(30, 22, k),
      armBackFore: lerp(108, 118, k),
      expression: 'angry',
    });
  } else if (idx === 1) {
    // Cross: rear hand straight with a stronger body lean.
    pose = grounded(34 + 14 * k, -20, -32 - 8 * k, 22 + 4 * k, {
      hipX: 3 + 9 * k,
      torso: 0.18 + 0.3 * k,
      head: -0.1 - 0.06 * k,
      armFrontUpper: lerp(50, 18, k),
      armFrontFore: lerp(126, 104, k),
      armBackUpper: lerp(lerp(28, 8, cock), 88, k),
      armBackFore: lerp(110, 88, k),
      expression: 'angry',
    });
  } else if (idx === 2) {
    // Hook: bent lead arm swings across the opponent's guard.
    pose = grounded(34 + 10 * k, -22, -28, 24, {
      hipX: 2 + 5 * k,
      torso: 0.2 + 0.18 * k,
      head: -0.12 - 0.08 * k,
      armFrontUpper: lerp(lerp(54, 80, cock), 74, k),
      armFrontFore: lerp(lerp(124, 96, cock), 154, k),
      armBackUpper: 30,
      armBackFore: 112 - 12 * k,
      expression: 'angry',
    });
  } else {
    // Uppercut: rising strike, body extends.
    pose = grounded(30 + 8 * k, -14 - 10 * k, -26 - 6 * k, 18 + 4 * k, {
      hipX: 4 + 8 * k,
      torso: 0.18 - 0.12 * k,
      head: -0.08 - 0.1 * k,
      armFrontUpper: lerp(lerp(52, 64, cock), 44, k),
      armFrontFore: lerp(lerp(124, 96, cock), 170, k),
      armBackUpper: 34 + 8 * k,
      armBackFore: 118 + 8 * k,
      expression: 'angry',
      glow: 0.2 * k,
    });
  }

  if (!onGround) {
    pose.hipY = -96;
    pose.legFrontThigh = 34;
    pose.legFrontShin = -24;
    pose.legBackThigh = -34;
    pose.legBackShin = 20;
    pose.torso = 0.1 + (pose.torso - 0.16) * 0.6;
  }
  return pose;
}

/* ------------------------------------------------------------------ */
/*  Reactions                                                          */
/* ------------------------------------------------------------------ */

function hurtPose(): Pose {
  return grounded(16, -6, -28, 22, {
    hipX: -5,
    torso: -0.38,
    head: -0.34,
    armFrontUpper: 6,
    armFrontFore: 62,
    armBackUpper: -72,
    armBackFore: -30,
    expression: 'hurt',
    glow: 0.1,
  });
}

function launchedPose(t: number, down: boolean): Pose {
  if (down) {
    return makePose({
      hipX: 0,
      hipY: -13,
      torso: -1.45,
      head: 0.12,
      legFrontThigh: 84,
      legFrontShin: 92,
      legBackThigh: 72,
      legBackShin: 88,
      armFrontUpper: 46,
      armFrontFore: 86,
      armBackUpper: -74,
      armBackFore: -92,
      expression: 'hurt',
      glow: 0.1,
    });
  }
  const w = Math.sin(t * 14) * 8;
  return makePose({
    hipX: 0,
    hipY: -94,
    torso: -0.78 + w * 0.01,
    head: -0.24,
    legFrontThigh: 76 + w,
    legFrontShin: 56 + w,
    legBackThigh: 38 - w,
    legBackShin: 8,
    armFrontUpper: 112 + w,
    armFrontFore: 152,
    armBackUpper: 66,
    armBackFore: 102,
    expression: 'hurt',
    glow: 0.15,
  });
}

function recoverPose(progress: number, defeat = false): Pose {
  const rise = defeat ? 0 : easeInOut(clamp(progress, 0, 1));
  const p = grounded(lerp(70, 30, rise), lerp(8, -18, rise), lerp(-8, -26, rise), lerp(86, 22, rise), {
    torso: lerp(0.62, 0.2, rise),
    head: defeat ? 0.42 : lerp(0.1, -0.06, rise),
    armFrontUpper: defeat ? 8 : lerp(42, 44, rise),
    armFrontFore: defeat ? 14 : lerp(22, 112, rise),
    armBackUpper: defeat ? 2 : lerp(34, 26, rise),
    armBackFore: defeat ? 8 : lerp(96, 104, rise),
    expression: defeat ? 'closed' : 'angry',
  });
  return p;
}

/* ------------------------------------------------------------------ */
/*  Special moves                                                      */
/* ------------------------------------------------------------------ */

function kaiokenCharge(t: number): Pose {
  const vib = Math.sin(t * 52) * 2.6;
  return grounded(46, -36, -46, 32, {
    hipX: vib * 0.5,
    torso: 0.26 + vib * 0.003,
    head: -0.17,
    armFrontUpper: 14 + vib,
    armFrontFore: 150 + vib,
    armBackUpper: -18 - vib,
    armBackFore: 146 - vib,
    expression: 'shout',
    glow: 1,
  });
}

function kaiokenStrike(p: number): Pose {
  const ext = easeOut(clamp(p / 0.35, 0, 1));
  const ret = easeInOut(clamp((p - 0.62) / 0.38, 0, 1));
  const k = ext * (1 - ret);
  return grounded(38 + 14 * k, -22, -38 - 6 * k, 26 + 4 * k, {
    hipX: 5 + 12 * k,
    torso: 0.24 + 0.3 * k,
    head: -0.15 - 0.06 * k,
    armFrontUpper: lerp(lerp(45, 6, k), 91, k),
    armFrontFore: lerp(140, 90, k),
    armBackUpper: lerp(-20, -36, k),
    armBackFore: lerp(110, 70, k),
    expression: 'shout',
    glow: 1,
  });
}

function galickCharge(t: number): Pose {
  const vib = Math.sin(t * 48) * 2.4;
  const k = clamp(t / 0.35, 0, 1);
  return grounded(42, -30, -42, 28, {
    hipX: vib * 0.4,
    torso: 0.12 + 0.08 * k,
    head: -0.12,
    armFrontUpper: 42 + vib * 0.6,
    armFrontFore: 128 + vib * 0.6,
    armBackUpper: 26 - vib * 0.6,
    armBackFore: 120 - vib * 0.6,
    expression: t > 0.2 ? 'shout' : 'angry',
    glow: 0.8,
  });
}

function galickFire(p: number): Pose {
  const kick = 1 - easeOut(clamp((p - 0.78) / 0.22, 0, 1));
  const j = Math.sin(p * 110) * 1.2 * kick;
  return grounded(44, -34, -46, 32, {
    hipX: -3 + j,
    torso: 0.24,
    head: -0.16,
    armFrontUpper: 90,
    armFrontFore: 90,
    armBackUpper: 80,
    armBackFore: 86,
    expression: 'shout',
    glow: 1,
    handFrontOpen: 1,
    handBackOpen: 1,
  });
}

function spiritGather(t: number): Pose {
  const vib = Math.sin(t * 44) * 1.8;
  const k = clamp(t / 0.4, 0, 1);
  return grounded(40, -28, -40, 26, {
    hipX: vib * 0.3,
    torso: -0.12 + 0.04 * k,
    head: -0.5,
    armFrontUpper: 168 + vib * 0.4,
    armFrontFore: 176,
    armBackUpper: 42,
    armBackFore: 118,
    expression: t > 0.3 ? 'shout' : 'angry',
    glow: 0.9,
    handFrontOpen: 1,
  });
}

function spiritForm(t: number): Pose {
  const vib = Math.sin(t * 48) * 2;
  return grounded(46, -42, -44, 36, {
    hipX: vib * 0.3,
    torso: 0.2,
    head: -0.05,
    armFrontUpper: 58 + vib * 0.5,
    armFrontFore: 136,
    armBackUpper: 42 - vib * 0.5,
    armBackFore: 126,
    expression: 'shout',
    glow: 1,
    handFrontOpen: 1,
    handBackOpen: 1,
  });
}

function spiritLaunchPose(p: number): Pose {
  const k = easeOut(clamp(p / 0.2, 0, 1));
  return grounded(38 + 8 * k, -24, -40, 28, {
    hipX: 4 + 8 * k,
    torso: 0.2 + 0.2 * k,
    head: -0.14,
    armFrontUpper: lerp(80, 92, k),
    armFrontFore: 92,
    armBackUpper: lerp(66, 82, k),
    armBackFore: 88,
    expression: 'shout',
    glow: 1,
    handFrontOpen: 1,
  });
}

function finalStance(t: number): Pose {
  const k = clamp(t / 0.3, 0, 1);
  return grounded(38, -28, -42, 28, {
    torso: 0.08,
    head: -0.12,
    armFrontUpper: lerp(55, 82, k),
    armFrontFore: lerp(118, 92, k),
    armBackUpper: 12,
    armBackFore: 118,
    expression: 'smirk',
    glow: 0.6,
  });
}

function finalGather(t: number): Pose {
  const vib = Math.sin(t * 48) * 2.2;
  return grounded(44, -34, -46, 32, {
    hipX: vib * 0.4,
    torso: 0.04 + vib * 0.002,
    head: -0.1,
    armFrontUpper: 86 + vib * 0.4,
    armFrontFore: 82,
    armBackUpper: 72 - vib * 0.4,
    armBackFore: 76,
    expression: t > 0.35 ? 'shout' : 'angry',
    glow: 1,
    handFrontOpen: 1,
    handBackOpen: 1,
  });
}

function finalFire(p: number): Pose {
  const kick = 1 - easeOut(clamp((p - 0.8) / 0.2, 0, 1));
  const j = Math.sin(p * 120) * 1.4 * kick;
  return grounded(44, -34, -48, 32, {
    hipX: -3 + j,
    torso: 0.22,
    head: -0.14,
    armFrontUpper: 92,
    armFrontFore: 92,
    armBackUpper: 80,
    armBackFore: 86,
    expression: 'shout',
    glow: 1,
    handFrontOpen: 1,
    handBackOpen: 1,
  });
}

function clashPose(t: number, id: FighterId): Pose {
  const s = Math.sin(t * 34);
  const f = 0.5 + 0.5 * s;
  const b = 0.5 - 0.5 * s;
  return grounded(34, -24, -34, 26, {
    hipX: 2 + 2 * s,
    torso: 0.24 + 0.04 * s,
    head: -0.12,
    armFrontUpper: lerp(50, 90, f),
    armFrontFore: lerp(122, 90, f),
    armBackUpper: lerp(22, 88, b),
    armBackFore: lerp(108, 88, b),
    expression: 'shout',
    glow: 0.7,
  });
}

function victoryPose(id: FighterId, t: number): Pose {
  const b = Math.sin(t * 3.6);
  if (id === 'goku') {
    return grounded(22, -12, -24, 14, {
      torso: 0.02,
      head: -0.05 + b * 0.02,
      armFrontUpper: 158 + b * 2,
      armFrontFore: 172 + b * 2,
      armBackUpper: 26,
      armBackFore: 112,
      expression: 'grin',
      glow: 0.35,
    });
  }
  return grounded(24, -14, -24, 14, {
    torso: -0.04 + b * 0.01,
    head: -0.08,
    armFrontUpper: 38,
    armFrontFore: 162 + b * 1.5,
    armBackUpper: 24,
    armBackFore: 150 - b * 1.5,
    expression: 'smirk',
    glow: 0.25,
  });
}

/* ------------------------------------------------------------------ */
/*  Dispatcher                                                         */
/* ------------------------------------------------------------------ */

export function computeTargetPose(c: PoseContext): Pose {
  const { state, stateTime: t, animTime, id } = c;
  switch (state) {
    case 'idle':
      return idlePose(id, animTime);
    case 'run':
      return runPose(id, animTime, c.vx);
    case 'jump':
      return jumpPose();
    case 'fall':
      return fallPose(animTime);
    case 'fly':
      return flyPose(c.flyKind, animTime);
    case 'land':
      return landPose(t);
    case 'dash':
      return dashPose();
    case 'punch':
      return attackPhase(clamp(t / c.attackDuration, 0, 1), id, c.attackIndex, c.onGround);
    case 'block':
      return blockPose(animTime);
    case 'charge':
      return chargePose(id, animTime);
    case 'kiBlast': {
      const p = clamp(t / 0.3, 0, 1);
      const k = Math.sin(clamp(p / 0.75, 0, 1) * Math.PI);
      const base = idlePose(id, 0);
      base.armFrontUpper = lerp(52, 90, k);
      base.armFrontFore = lerp(128, 90, k);
      base.armBackUpper = lerp(30, 22, k);
      base.armBackFore = lerp(108, 116, k);
      base.torso = 0.16 + 0.1 * k;
      base.expression = 'angry';
      base.glow = 0.4 * k;
      return base;
    }
    case 'hurt':
      return hurtPose();
    case 'launched':
      return launchedPose(t, false);
    case 'down':
      return launchedPose(t, true);
    case 'recover':
      return recoverPose(clamp(t / 0.36, 0, 1));
    case 'superKaiokenCharge':
      return kaiokenCharge(t);
    case 'superKaiokenDash':
      return makePose({
        ...dashPose(),
        armFrontUpper: 34,
        armFrontFore: 142,
        armBackUpper: -72,
        armBackFore: -46,
        torso: 1.2,
        glow: 1,
      });
    case 'superKaiokenStrike':
      return kaiokenStrike(clamp(t / 0.42, 0, 1));
    case 'superKaiokenRecover':
      return idlePose(id, animTime);
    case 'superGalickCharge':
      return galickCharge(t);
    case 'superGalickFire':
      return galickFire(clamp(t / 0.62, 0, 1));
    case 'superGalickRecover':
      return idlePose(id, animTime);
    case 'ultSpiritGather':
      return spiritGather(t);
    case 'ultSpiritForm':
      return spiritForm(t);
    case 'ultSpiritLaunch':
      return spiritLaunchPose(clamp(t / 0.36, 0, 1));
    case 'ultSpiritRecover':
      return idlePose(id, animTime);
    case 'ultFinalStance':
      return finalStance(t);
    case 'ultFinalGather':
      return finalGather(t);
    case 'ultFinalFire':
      return finalFire(clamp(t / 0.55, 0, 1));
    case 'ultFinalRecover':
      return idlePose(id, animTime);
    case 'clash':
      return clashPose(animTime, id);
    case 'victory':
      return victoryPose(id, animTime);
    case 'defeat':
      return recoverPose(1, true);
    default:
      return idlePose(id, animTime);
  }
}
