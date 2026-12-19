import type { FighterId } from './types';
import type { Expression, Pose } from './types';

export interface CharacterLook {
  id: FighterId;
  name: string;
  title: string;
  skin: string;
  skinShade: string;
  skinLine: string;
  hair: string;
  hairHi: string;
  eye: string;
  outfit: 'goku' | 'vegeta';
  primary: string;
  primaryShade: string;
  primaryHi: string;
  secondary: string;
  secondaryShade: string;
  secondaryHi: string;
  accent: string;
  accentShade: string;
  boot: string;
  bootShade: string;
  bootHi: string;
  glove: string;
  gloveShade: string;
  aura: string;
  aura2: string;
  blast: string;
  blastCore: string;
}

export const GOKU_LOOK: CharacterLook = {
  id: 'goku',
  name: 'GOKU',
  title: 'Earth-raised Saiyan',
  skin: '#f5b27b',
  skinShade: '#cf7c4e',
  skinLine: '#3d1d12',
  hair: '#12131c',
  hairHi: '#4a5374',
  eye: '#1d8fa8',
  outfit: 'goku',
  primary: '#f57c1f',
  primaryShade: '#c54f0b',
  primaryHi: '#ffb055',
  secondary: '#1c3f95',
  secondaryShade: '#0f255f',
  secondaryHi: '#3e6ad0',
  accent: '#e23a2e',
  accentShade: '#9e1f1c',
  boot: '#1c2f6b',
  bootShade: '#0e1a44',
  bootHi: '#3f5eb5',
  glove: '#f5b27b',
  gloveShade: '#cf7c4e',
  aura: '#ff5a2a',
  aura2: '#ffd35a',
  blast: '#35b8ff',
  blastCore: '#e8fbff',
};

export const VEGETA_LOOK: CharacterLook = {
  id: 'vegeta',
  name: 'VEGETA',
  title: 'Prince of all Saiyans',
  skin: '#f4c198',
  skinShade: '#cc8962',
  skinLine: '#3a1c12',
  hair: '#0f1019',
  hairHi: '#4a4f7a',
  eye: '#2b1e68',
  outfit: 'vegeta',
  primary: '#1f4fc4',
  primaryShade: '#103182',
  primaryHi: '#5185f2',
  secondary: '#e9ecf5',
  secondaryShade: '#9aa4bf',
  secondaryHi: '#ffffff',
  accent: '#f1c035',
  accentShade: '#b07c12',
  boot: '#eef0f6',
  bootShade: '#9da7c1',
  bootHi: '#ffffff',
  glove: '#f3f4f9',
  gloveShade: '#a6afc6',
  aura: '#9d4dff',
  aura2: '#e7c4ff',
  blast: '#c06bff',
  blastCore: '#fbeaff',
};

export function lookFor(id: FighterId): CharacterLook {
  return id === 'goku' ? GOKU_LOOK : VEGETA_LOOK;
}

export const POSE_KEYS = [
  'hipX',
  'hipY',
  'torso',
  'head',
  'chest',
  'shoulderFront',
  'shoulderBack',
  'armBackUpper',
  'armBackFore',
  'armFrontUpper',
  'armFrontFore',
  'legBackThigh',
  'legBackShin',
  'legFrontThigh',
  'legFrontShin',
  'footFront',
  'footBack',
  'chestLift',
  'handFrontOpen',
  'handBackOpen',
  'glow',
] as const;

export function clonePose(p: Pose): Pose {
  return { ...p };
}

export function makePose(partial: Partial<Pose> = {}): Pose {
  return {
    hipX: 0,
    hipY: -86,
    torso: 0,
    head: 0,
    chest: 0,
    shoulderFront: 0,
    shoulderBack: 0,
    armBackUpper: 18,
    armBackFore: 95,
    armFrontUpper: 45,
    armFrontFore: 120,
    legBackThigh: -22,
    legBackShin: 14,
    legFrontThigh: 26,
    legFrontShin: -12,
    footFront: 0,
    footBack: 0,
    chestLift: 0,
    expression: 'neutral',
    handFrontOpen: 0,
    handBackOpen: 0,
    glow: 0,
    ...partial,
  };
}

/** Smoothly move the displayed pose toward the target pose. */
export function blendPose(current: Pose, target: Pose, t: number): Pose {
  const k = Math.max(0, Math.min(1, t));
  for (const key of POSE_KEYS) {
    (current[key] as number) += ((target[key] as number) - (current[key] as number)) * k;
  }
  current.expression = target.expression;
  return current;
}

export interface RigDrawOptions {
  silhouette?: string;
  alpha?: number;
}

interface Pt {
  x: number;
  y: number;
}

const D2R = Math.PI / 180;

function endPoint(p: Pt, angleDeg: number, len: number): Pt {
  const a = angleDeg * D2R;
  return { x: p.x + Math.sin(a) * len, y: p.y + Math.cos(a) * len };
}

function strokeLimb(
  ctx: CanvasRenderingContext2D,
  p1: Pt,
  p2: Pt,
  width: number,
  base: string,
  shade: string,
  outline: string,
  sil?: string
) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.strokeStyle = sil ?? outline;
  ctx.lineWidth = width + 4.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  if (sil) {
    ctx.strokeStyle = sil;
  } else {
    const g = ctx.createLinearGradient(
      p1.x + nx * width * 0.55,
      p1.y + ny * width * 0.55,
      p1.x - nx * width * 0.55,
      p1.y - ny * width * 0.55
    );
    g.addColorStop(0, base);
    g.addColorStop(0.55, base);
    g.addColorStop(1, shade);
    ctx.strokeStyle = g;
  }
  ctx.lineWidth = width;
  ctx.stroke();
  if (!sil) {
    // Small bright rim along the lit side.
    ctx.beginPath();
    ctx.moveTo(p1.x + dx * 0.12 - nx * width * 0.2, p1.y + dy * 0.12 - ny * width * 0.2);
    ctx.lineTo(p1.x + dx * 0.86 - nx * width * 0.2, p1.y + dy * 0.86 - ny * width * 0.2);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = Math.max(1.4, width * 0.15);
    ctx.stroke();
  }
}

function poly(ctx: CanvasRenderingContext2D, pts: number[][], fill: string, line: string, lw = 2.2) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function fillStroke(
  ctx: CanvasRenderingContext2D,
  fill: string | CanvasGradient,
  line: string,
  lw = 2.2
) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawHand(
  ctx: CanvasRenderingContext2D,
  wrist: Pt,
  angleDeg: number,
  open: number,
  fill: string,
  shade: string,
  line: string,
  sil?: string
) {
  const r = 6.4 + open * 1.2;
  ctx.save();
  ctx.translate(wrist.x, wrist.y);
  ctx.rotate(-angleDeg * D2R);
  ctx.beginPath();
  ctx.ellipse(0, 1.5, r + 1.6, r + 0.5, 0, 0, Math.PI * 2);
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, sil ?? fill);
  g.addColorStop(1, sil ?? shade);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = sil ?? line;
  ctx.lineWidth = 2.1;
  ctx.stroke();
  if (!sil && open > 0.35) {
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(1.5, i * 2.6 + 1);
      ctx.lineTo(7.5, i * 3.1 + 1);
      ctx.stroke();
    }
  } else if (!sil) {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2, -1);
    ctx.quadraticCurveTo(1, 1.6, 3.4, -0.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFoot(
  ctx: CanvasRenderingContext2D,
  ankle: Pt,
  shinDeg: number,
  look: CharacterLook,
  sil?: string,
  footDeg = 0
) {
  ctx.save();
  // Shift up so the sole of the boot sits exactly on the rig origin line.
  ctx.translate(ankle.x, ankle.y - 6);
  ctx.rotate(-(shinDeg + footDeg) * D2R);
  // Boot sole and upper.
  ctx.beginPath();
  ctx.moveTo(-8, -6);
  ctx.quadraticCurveTo(-9, 3, -6, 6);
  ctx.lineTo(15, 6.5);
  ctx.quadraticCurveTo(21, 5.5, 19.5, 1.5);
  ctx.quadraticCurveTo(14, -3.5, 5, -6.5);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -7, 0, 8);
  g.addColorStop(0, sil ?? look.boot);
  g.addColorStop(1, sil ?? look.bootShade);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = sil ?? look.skinLine;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  if (!sil) {
    ctx.beginPath();
    ctx.moveTo(-5, 2.5);
    ctx.lineTo(16, 2.8);
    ctx.strokeStyle = look.outfit === 'vegeta' ? look.accent : look.secondaryHi;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    if (look.outfit === 'vegeta') {
      ctx.beginPath();
      ctx.moveTo(11, -3);
      ctx.quadraticCurveTo(18, -1.5, 19, 3.5);
      ctx.lineTo(10, 5.4);
      ctx.closePath();
      ctx.fillStyle = look.accent;
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(5, -5.5);
      ctx.lineTo(9, 2.3);
      ctx.strokeStyle = look.accent;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Draws a complete articulated anime fighter in local space (origin = feet, +x = facing).
 * The caller handles world translation and horizontal mirroring.
 */
export function drawRig(
  ctx: CanvasRenderingContext2D,
  look: CharacterLook,
  pose: Pose,
  opts: RigDrawOptions = {}
) {
  const sil = opts.silhouette;
  const line = sil ?? look.skinLine;
  const alpha = opts.alpha ?? 1;
  ctx.save();
  if (alpha < 1) ctx.globalAlpha *= alpha;

  const hip: Pt = { x: pose.hipX, y: pose.hipY };
  const torso = pose.torso * D2R;
  const sinT = Math.sin(torso);
  // Chest = hip + rotate(0,-50). Longer torso and legs give adult Saiyan proportions.
  const chest: Pt = { x: hip.x + 50 * sinT, y: hip.y - 50 * Math.cos(torso) };
  // Spine bend at the chest: shoulders, neck and head follow this angle.
  const upper = torso + pose.chest;

  const rot = (x: number, y: number, a: number): Pt => ({
    x: x * Math.cos(a) - y * Math.sin(a),
    y: x * Math.sin(a) + y * Math.cos(a),
  });

  const neckBase: Pt = { x: chest.x + rot(0, -6, upper).x, y: chest.y + rot(0, -6, upper).y };
  const headC: Pt = {
    x: chest.x + rot(0, -22, upper + pose.head * D2R).x,
    y: chest.y + rot(0, -22, upper + pose.head * D2R).y,
  };

  const shoulderBackA = upper + pose.shoulderBack * D2R;
  const shoulderFrontA = upper + pose.shoulderFront * D2R;
  const shoulderBack: Pt = { x: chest.x + rot(-6, 3, shoulderBackA).x, y: chest.y + rot(-6, 3, shoulderBackA).y };
  const shoulderFront: Pt = { x: chest.x + rot(5, 3, shoulderFrontA).x, y: chest.y + rot(5, 3, shoulderFrontA).y };
  const hipBack: Pt = { x: hip.x - 5, y: hip.y + 1 };
  const hipFront: Pt = { x: hip.x + 5, y: hip.y + 1 };

  const armBackElbow = endPoint(shoulderBack, pose.armBackUpper, 28);
  const armBackWrist = endPoint(armBackElbow, pose.armBackFore, 26);
  const armFrontElbow = endPoint(shoulderFront, pose.armFrontUpper, 28);
  const armFrontWrist = endPoint(armFrontElbow, pose.armFrontFore, 26);

  const kneeBack = endPoint(hipBack, pose.legBackThigh, 43);
  const ankleBack = endPoint(kneeBack, pose.legBackShin, 43);
  const kneeFront = endPoint(hipFront, pose.legFrontThigh, 43);
  const ankleFront = endPoint(kneeFront, pose.legFrontShin, 43);

  const bodyLine = sil ?? '#26130d';

  /* ---------------- BACK ARM ---------------- */
  if (look.outfit === 'goku') {
    // Rolled sleeve, bare forearm, blue wristband.
    strokeLimb(ctx, shoulderBack, armBackElbow, 14.5, sil ?? look.primary, sil ?? look.primaryShade, bodyLine, sil);
    strokeLimb(ctx, armBackElbow, armBackWrist, 11.2, sil ?? look.skin, sil ?? look.skinShade, bodyLine, sil);
    const bandA = endPoint(armBackElbow, pose.armBackFore, 16.5);
    strokeLimb(ctx, bandA, armBackWrist, 12.6, sil ?? look.secondary, sil ?? look.secondaryShade, bodyLine, sil);
  } else {
    strokeLimb(ctx, shoulderBack, armBackElbow, 12.5, sil ?? look.primary, sil ?? look.primaryShade, bodyLine, sil);
    strokeLimb(ctx, armBackElbow, armBackWrist, 9.8, sil ?? look.primary, sil ?? look.primaryShade, bodyLine, sil);
    const gloveA = endPoint(armBackElbow, pose.armBackFore, 11);
    strokeLimb(ctx, gloveA, armBackWrist, 11.2, sil ?? look.glove, sil ?? look.gloveShade, bodyLine, sil);
  }
  drawHand(ctx, armBackWrist, pose.armBackFore, pose.handBackOpen, look.glove, look.gloveShade, bodyLine, sil);
  if (look.outfit === 'vegeta') {
    // Shoulder guard
    ctx.save();
    ctx.translate(shoulderBack.x, shoulderBack.y);
    ctx.rotate(torso - 0.2);
    ctx.beginPath();
    ctx.ellipse(-2, 0, 14.5, 12.5, 0, 0, Math.PI * 2);
    const sg = ctx.createLinearGradient(-12, -12, 10, 10);
    sg.addColorStop(0, sil ?? look.accent);
    sg.addColorStop(1, sil ?? look.accentShade);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = sil ?? '#3b2708';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    if (!sil) {
      ctx.beginPath();
      ctx.ellipse(-3, -3, 8, 5, -0.35, Math.PI * 1.05, Math.PI * 1.85);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------------- BACK LEG ---------------- */
  if (look.outfit === 'goku') {
    strokeLimb(ctx, hipBack, kneeBack, 20.5, sil ?? look.primary, sil ?? look.primaryShade, bodyLine, sil);
    strokeLimb(ctx, kneeBack, ankleBack, 16.5, sil ?? look.primary, sil ?? look.primaryShade, bodyLine, sil);
  } else {
    strokeLimb(ctx, hipBack, kneeBack, 18, sil ?? look.primary, sil ?? look.primaryShade, bodyLine, sil);
    strokeLimb(ctx, kneeBack, ankleBack, 14, sil ?? look.primary, sil ?? look.primaryShade, bodyLine, sil);
  }
  {
    const cuff = endPoint(kneeBack, pose.legBackShin, 23);
    strokeLimb(ctx, cuff, ankleBack, 13.2, sil ?? look.boot, sil ?? look.bootShade, bodyLine, sil);
    if (!sil) {
      ctx.beginPath();
      ctx.moveTo(cuff.x - 5.5, cuff.y - 2.5);
      ctx.lineTo(cuff.x + 5.5, cuff.y + 2.5);
      ctx.strokeStyle = look.outfit === 'vegeta' ? look.accent : look.secondaryHi;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    drawFoot(ctx, ankleBack, pose.legBackShin, look, sil, pose.footBack);
  }

  /* ---------------- TORSO ---------------- */
  ctx.save();
  ctx.translate(hip.x, hip.y);
  ctx.rotate(torso);
  // Note: after rotate(torso), local "up" is negative Y and forward is +X.

  // Base body silhouette.
  ctx.beginPath();
  ctx.moveTo(-13, 3);
  ctx.quadraticCurveTo(-18, -8, -18, -31);
  ctx.quadraticCurveTo(-19, -44, -7, -47);
  ctx.quadraticCurveTo(5, -50, 15, -43);
  ctx.quadraticCurveTo(21, -36, 20, -24);
  ctx.quadraticCurveTo(19, -10, 13, 2);
  ctx.closePath();
  if (sil) {
    ctx.fillStyle = sil;
    ctx.fill();
  } else if (look.outfit === 'goku') {
    const tg = ctx.createLinearGradient(-18, -34, 19, -8);
    tg.addColorStop(0, look.primary);
    tg.addColorStop(0.55, look.primary);
    tg.addColorStop(1, look.primaryShade);
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.strokeStyle = bodyLine;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Blue undershirt at the collar.
    ctx.beginPath();
    ctx.moveTo(2, -48);
    ctx.quadraticCurveTo(9, -47, 16, -42);
    ctx.lineTo(11, -27);
    ctx.quadraticCurveTo(5, -31, -1, -44);
    ctx.closePath();
    const ug = ctx.createLinearGradient(0, -46, 12, -28);
    ug.addColorStop(0, look.secondaryHi);
    ug.addColorStop(1, look.secondary);
    ctx.fillStyle = ug;
    ctx.fill();
    ctx.strokeStyle = bodyLine;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Fold shadows and highlights.
    ctx.beginPath();
    ctx.moveTo(-10, -40);
    ctx.quadraticCurveTo(-14, -28, -9, -14);
    ctx.strokeStyle = 'rgba(120,40,0,0.45)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(14, -38);
    ctx.quadraticCurveTo(17, -28, 16, -18);
    ctx.strokeStyle = 'rgba(255,205,130,0.65)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-11, -10);
    ctx.quadraticCurveTo(2, -6, 12, -11);
    ctx.strokeStyle = 'rgba(110,35,0,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    const tg = ctx.createLinearGradient(-18, -34, 19, -8);
    tg.addColorStop(0, look.primary);
    tg.addColorStop(0.5, look.primary);
    tg.addColorStop(1, look.primaryShade);
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.strokeStyle = bodyLine;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // White Saiyan chest armor.
    ctx.beginPath();
    ctx.moveTo(-17, -34);
    ctx.quadraticCurveTo(-17, -45, -8, -47);
    ctx.lineTo(-1, -39);
    ctx.lineTo(6, -46);
    ctx.quadraticCurveTo(15, -46, 19, -38);
    ctx.quadraticCurveTo(21, -28, 17, -18);
    ctx.quadraticCurveTo(6, -12, -3, -16);
    ctx.quadraticCurveTo(-11, -22, -17, -34);
    ctx.closePath();
    const ag = ctx.createLinearGradient(-14, -46, 16, -16);
    ag.addColorStop(0, look.secondaryHi);
    ag.addColorStop(0.5, look.secondary);
    ag.addColorStop(1, look.secondaryShade);
    ctx.fillStyle = ag;
    ctx.fill();
    ctx.strokeStyle = bodyLine;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Pectoral panel lines.
    ctx.beginPath();
    ctx.moveTo(1, -38);
    ctx.lineTo(2, -24);
    ctx.quadraticCurveTo(8, -17, 16, -21);
    ctx.strokeStyle = 'rgba(45,55,80,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1, -38);
    ctx.quadraticCurveTo(-6, -33, -8, -25);
    ctx.stroke();
    // Chest highlights.
    ctx.beginPath();
    ctx.moveTo(-11, -38);
    ctx.quadraticCurveTo(-6, -43, 0, -42);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // Yellow rib guards.
    ctx.beginPath();
    ctx.moveTo(12, -15);
    ctx.lineTo(19, -12);
    ctx.lineTo(16, 0);
    ctx.lineTo(10, -3);
    ctx.closePath();
    ctx.fillStyle = look.accent;
    ctx.fill();
    ctx.strokeStyle = '#5a3d08';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-13, -16);
    ctx.lineTo(-19, -19);
    ctx.lineTo(-15, -5);
    ctx.lineTo(-11, -4);
    ctx.closePath();
    ctx.fillStyle = look.accentShade;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Belt is drawn in world (torso-rotated) coordinates so it sits on the hip line.
  if (!sil) {
    ctx.save();
    ctx.translate(hip.x, hip.y);
    ctx.rotate(torso);
    if (look.outfit === 'goku') {
      ctx.beginPath();
      ctx.roundRect(-15, -11, 29, 9.5, 4);
      const bg = ctx.createLinearGradient(0, -11, 0, -1);
      bg.addColorStop(0, look.secondaryHi);
      bg.addColorStop(1, look.secondary);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = bodyLine;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-13.5, -5, 7, 13, 3);
      ctx.fillStyle = look.secondary;
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(-14, -9, 27, 6, 2);
      ctx.fillStyle = look.secondaryShade;
      ctx.fill();
      ctx.strokeStyle = bodyLine;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------------- FRONT LEG ---------------- */
  if (look.outfit === 'goku') {
    strokeLimb(ctx, hipFront, kneeFront, 21.5, sil ?? look.primary, sil ?? look.primaryShade, bodyLine, sil);
    strokeLimb(ctx, kneeFront, ankleFront, 17, sil ?? look.primary, sil ?? look.primaryShade, bodyLine, sil);
  } else {
    strokeLimb(ctx, hipFront, kneeFront, 18.6, sil ?? look.primary, sil ?? look.primaryShade, bodyLine, sil);
    strokeLimb(ctx, kneeFront, ankleFront, 14.6, sil ?? look.primary, sil ?? look.primaryShade, bodyLine, sil);
  }
  {
    const cuff = endPoint(kneeFront, pose.legFrontShin, 23);
    strokeLimb(ctx, cuff, ankleFront, 13.4, sil ?? look.boot, sil ?? look.bootShade, bodyLine, sil);
    if (!sil) {
      ctx.beginPath();
      ctx.moveTo(cuff.x - 5.5, cuff.y - 2.5);
      ctx.lineTo(cuff.x + 5.5, cuff.y + 2.5);
      ctx.strokeStyle = look.outfit === 'vegeta' ? look.accent : look.secondaryHi;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    drawFoot(ctx, ankleFront, pose.legFrontShin, look, sil, pose.footFront);
  }

  /* ---------------- NECK & HEAD ---------------- */
  strokeLimb(ctx, neckBase, headC, 9.4, sil ?? look.skin, sil ?? look.skinShade, bodyLine, sil);

  ctx.save();
  ctx.translate(headC.x, headC.y);
  ctx.rotate(upper + pose.head * D2R);

  // Ear.
  ctx.beginPath();
  ctx.ellipse(-8, 2, 5, 7.2, -0.15, 0, Math.PI * 2);
  ctx.fillStyle = sil ?? look.skinShade;
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Face.
  ctx.beginPath();
  ctx.moveTo(-12, -11);
  ctx.quadraticCurveTo(-2, -19, 9, -15);
  ctx.quadraticCurveTo(14, -11, 15, -3);
  ctx.quadraticCurveTo(17, 2, 16, 5);
  ctx.quadraticCurveTo(15, 10, 9, 14);
  ctx.quadraticCurveTo(2, 18, -5, 15);
  ctx.quadraticCurveTo(-12, 11, -14, 3);
  ctx.quadraticCurveTo(-15, -5, -12, -11);
  ctx.closePath();
  if (sil) {
    ctx.fillStyle = sil;
    ctx.fill();
  } else {
    const fg = ctx.createLinearGradient(-10, -14, 12, 14);
    fg.addColorStop(0, look.skin);
    fg.addColorStop(0.62, look.skin);
    fg.addColorStop(1, look.skinShade);
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.strokeStyle = bodyLine;
    ctx.lineWidth = 2.3;
    ctx.stroke();
  }

  if (!sil) {
    const ex = pose.expression;
    // Cheek / jaw shading.
    ctx.beginPath();
    ctx.moveTo(-9, 8);
    ctx.quadraticCurveTo(-2, 15, 5, 14);
    ctx.strokeStyle = 'rgba(110,50,25,0.35)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Eye.
    const eyeX = 8.4;
    const eyeY = -1.8;
    if (ex === 'grin') {
      ctx.beginPath();
      ctx.moveTo(eyeX - 4.5, eyeY + 1);
      ctx.quadraticCurveTo(eyeX, eyeY - 4.2, eyeX + 5.2, eyeY + 0.5);
      ctx.strokeStyle = bodyLine;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    } else if (ex === 'hurt' || ex === 'closed') {
      ctx.beginPath();
      ctx.moveTo(eyeX - 4.5, eyeY - 2.2);
      ctx.lineTo(eyeX + 0.5, eyeY + 0.8);
      ctx.lineTo(eyeX - 4.2, eyeY + 3.4);
      ctx.strokeStyle = bodyLine;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else {
      const narrow = ex === 'angry' || ex === 'shout' ? 2.2 : ex === 'smirk' ? 1.1 : 0;
      ctx.beginPath();
      ctx.moveTo(eyeX - 5, eyeY + 0.5);
      ctx.quadraticCurveTo(eyeX - 1, eyeY - 4.6 + narrow, eyeX + 3.4, eyeY - 3.4 + narrow);
      ctx.quadraticCurveTo(eyeX + 6.2, eyeY - 1.2, eyeX + 5.2, eyeY + 0.8);
      ctx.quadraticCurveTo(eyeX + 0.4, eyeY + 3.6, eyeX - 5, eyeY + 0.5);
      ctx.closePath();
      ctx.fillStyle = '#fbfbfd';
      ctx.fill();
      ctx.strokeStyle = bodyLine;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Iris.
      ctx.beginPath();
      ctx.ellipse(eyeX + 1.8, eyeY + 0.1 - narrow * 0.2, 2.5, 3.1 - narrow * 0.35, 0, 0, Math.PI * 2);
      ctx.fillStyle = look.eye;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(eyeX + 2.1, eyeY + 0.1, 1.15, 1.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#0b0c12';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(eyeX + 0.9, eyeY - 1.2, 0.8, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      if (ex === 'smirk') {
        // Half-lidded, arrogant look.
        ctx.beginPath();
        ctx.moveTo(eyeX - 5, eyeY - 0.6);
        ctx.quadraticCurveTo(eyeX, eyeY - 3.2, eyeX + 5.6, eyeY - 1.8);
        ctx.strokeStyle = look.skin;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
    }

    // Eyebrow.
    const browColor = look.hair;
    ctx.strokeStyle = browColor;
    ctx.lineWidth = 2.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (ex === 'angry' || ex === 'shout') {
      ctx.moveTo(2.2, -6.4);
      ctx.lineTo(15, -11.2);
    } else if (ex === 'hurt' || ex === 'grin' || ex === 'closed') {
      ctx.moveTo(2.2, -10.2);
      ctx.lineTo(14.5, -9.2);
    } else if (ex === 'smirk') {
      ctx.moveTo(2.4, -8.6);
      ctx.quadraticCurveTo(9, -12.8, 15.2, -9.6);
    } else {
      ctx.moveTo(2.2, -8.2);
      ctx.lineTo(15, -10.2);
    }
    ctx.stroke();

    // Nose.
    ctx.strokeStyle = 'rgba(70,32,18,0.8)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(15, -2);
    ctx.lineTo(17.5, 4.2);
    ctx.lineTo(13.5, 5.4);
    ctx.stroke();

    // Mouth.
    ctx.strokeStyle = bodyLine;
    ctx.lineWidth = 1.8;
    if (ex === 'shout') {
      ctx.beginPath();
      ctx.moveTo(7, 8.2);
      ctx.quadraticCurveTo(11, 6.4, 14.5, 7.4);
      ctx.quadraticCurveTo(14, 13.2, 10.2, 13.6);
      ctx.quadraticCurveTo(7.2, 12.6, 7, 8.2);
      ctx.closePath();
      ctx.fillStyle = '#5e1216';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(8, 8.6);
      ctx.lineTo(14, 7.8);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.7;
      ctx.stroke();
    } else if (ex === 'grin') {
      ctx.beginPath();
      ctx.moveTo(5.8, 8.2);
      ctx.quadraticCurveTo(11, 14.2, 15.5, 7.2);
      ctx.quadraticCurveTo(10.6, 9.2, 5.8, 8.2);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
    } else if (ex === 'smirk') {
      ctx.beginPath();
      ctx.moveTo(7.2, 9.6);
      ctx.quadraticCurveTo(11.2, 11.2, 14.6, 6.8);
      ctx.stroke();
    } else if (ex === 'hurt') {
      ctx.beginPath();
      ctx.ellipse(10.8, 10.2, 3.1, 2.4, -0.15, 0, Math.PI * 2);
      ctx.fillStyle = '#5e1216';
      ctx.fill();
      ctx.stroke();
    } else if (ex === 'closed') {
      ctx.beginPath();
      ctx.moveTo(8, 10);
      ctx.quadraticCurveTo(11, 8.8, 14, 10.4);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(7.6, 9.8);
      ctx.quadraticCurveTo(10.5, 8.4, 13.8, 9.6);
      ctx.stroke();
    }

    /* ----- HAIR ----- */
    const hair = look.hair;
    const hl = look.hairHi;
    const hlw = 2.1;
    if (look.outfit === 'goku') {
      // Back and top spikes: wild, rounded Saiyan silhouette.
      poly(ctx, [[-13, 0], [-30, 9], [-18, -9]], hair, bodyLine, 2.2);
      poly(ctx, [[-14, -8], [-34, -15], [-17, -18]], hair, bodyLine, 2.2);
      poly(ctx, [[-12, -15], [-25, -34], [-2, -22]], hair, bodyLine, 2.2);
      poly(ctx, [[-4, -18], [-10, -41], [5, -21]], hair, bodyLine, 2.2);
      poly(ctx, [[2, -19], [9, -43], [11, -18]], hair, bodyLine, 2.2);
      poly(ctx, [[8, -18], [24, -32], [15, -9]], hair, bodyLine, 2.2);
      poly(ctx, [[10, -14], [21, -9], [15, -2], [9, -8]], hair, bodyLine, 2.2);
      poly(ctx, [[5, -8], [10, 4], [2, -2]], hair, bodyLine, 2.1);
      // Cap / roots.
      ctx.beginPath();
      ctx.moveTo(-17, 3);
      ctx.quadraticCurveTo(-20, -8, -12, -18);
      ctx.quadraticCurveTo(2, -25, 14, -17);
      ctx.quadraticCurveTo(19, -11, 15, -5);
      ctx.quadraticCurveTo(9, -12, 4, -9);
      ctx.quadraticCurveTo(-3, -5, -10, -8);
      ctx.quadraticCurveTo(-13, -2, -17, 3);
      ctx.closePath();
      ctx.fillStyle = hair;
      ctx.fill();
      ctx.strokeStyle = bodyLine;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // Highlights.
      ctx.strokeStyle = hl;
      ctx.lineWidth = hlw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-7, -20);
      ctx.lineTo(-11, -31);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(1, -21);
      ctx.lineTo(5, -35);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(9, -19);
      ctx.lineTo(17, -26);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-16, -11);
      ctx.lineTo(-24, -14);
      ctx.stroke();
    } else {
      // Vegeta: tall flame-like hair with a sharp widow's peak.
      poly(ctx, [[-15, 2], [-27, 11], [-18, -7]], hair, bodyLine, 2.2);
      poly(ctx, [[-16, -6], [-31, -24], [-12, -17]], hair, bodyLine, 2.2);
      poly(ctx, [[-11, -15], [-18, -39], [-2, -19]], hair, bodyLine, 2.2);
      poly(ctx, [[-4, -17], [-5, -47], [6, -20]], hair, bodyLine, 2.2);
      poly(ctx, [[4, -18], [11, -45], [13, -16]], hair, bodyLine, 2.2);
      poly(ctx, [[10, -15], [25, -34], [17, -8]], hair, bodyLine, 2.2);
      poly(ctx, [[12, -11], [22, -18], [16, -4]], hair, bodyLine, 2.2);
      poly(ctx, [[5, -8], [10, 5], [1, -3]], hair, bodyLine, 2.1);
      // Cap with widow's peak at x ~ 10, y ~ -3.
      ctx.beginPath();
      ctx.moveTo(-17, 3);
      ctx.quadraticCurveTo(-21, -8, -12, -18);
      ctx.quadraticCurveTo(0, -24, 12, -17);
      ctx.quadraticCurveTo(18, -13, 18, -7);
      ctx.lineTo(9.5, 1);
      ctx.lineTo(3, -12);
      ctx.quadraticCurveTo(-4, -8, -10, -9);
      ctx.quadraticCurveTo(-14, -3, -17, 3);
      ctx.closePath();
      ctx.fillStyle = hair;
      ctx.fill();
      ctx.strokeStyle = bodyLine;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // Hairline peak accent.
      ctx.strokeStyle = hl;
      ctx.lineWidth = hlw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(9.5, 0.4);
      ctx.lineTo(4.5, -8.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, -20);
      ctx.lineTo(-11, -33);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(2, -21);
      ctx.lineTo(1, -38);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(10, -19);
      ctx.lineTo(14, -34);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(15, -15);
      ctx.lineTo(21, -26);
      ctx.stroke();
    }
  }

  ctx.restore(); // head

  /* ---------------- FRONT ARM ---------------- */
  if (look.outfit === 'goku') {
    strokeLimb(ctx, shoulderFront, armFrontElbow, 15, sil ?? look.primary, sil ?? look.primaryShade, bodyLine, sil);
    strokeLimb(ctx, armFrontElbow, armFrontWrist, 11.6, sil ?? look.skin, sil ?? look.skinShade, bodyLine, sil);
    const bandA = endPoint(armFrontElbow, pose.armFrontFore, 16.5);
    strokeLimb(ctx, bandA, armFrontWrist, 13, sil ?? look.secondary, sil ?? look.secondaryShade, bodyLine, sil);
  } else {
    strokeLimb(ctx, shoulderFront, armFrontElbow, 13, sil ?? look.primary, sil ?? look.primaryShade, bodyLine, sil);
    strokeLimb(ctx, armFrontElbow, armFrontWrist, 10.2, sil ?? look.primary, sil ?? look.primaryShade, bodyLine, sil);
    const gloveA = endPoint(armFrontElbow, pose.armFrontFore, 11);
    strokeLimb(ctx, gloveA, armFrontWrist, 11.6, sil ?? look.glove, sil ?? look.gloveShade, bodyLine, sil);
  }
  drawHand(ctx, armFrontWrist, pose.armFrontFore, pose.handFrontOpen, look.glove, look.gloveShade, bodyLine, sil);
  if (look.outfit === 'vegeta') {
    ctx.save();
    ctx.translate(shoulderFront.x, shoulderFront.y);
    ctx.rotate(torso - 0.2);
    ctx.beginPath();
    ctx.ellipse(1, 0, 15.5, 13, 0, 0, Math.PI * 2);
    const sg = ctx.createLinearGradient(-12, -12, 12, 12);
    sg.addColorStop(0, sil ?? look.accent);
    sg.addColorStop(0.55, sil ?? look.accent);
    sg.addColorStop(1, sil ?? look.accentShade);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = sil ?? '#3b2708';
    ctx.lineWidth = 2.3;
    ctx.stroke();
    if (!sil) {
      ctx.beginPath();
      ctx.ellipse(0, -3, 9, 5.4, -0.3, Math.PI * 1.05, Math.PI * 1.85);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-8, 5);
      ctx.lineTo(9, 4);
      ctx.strokeStyle = 'rgba(100,65,8,0.45)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}
