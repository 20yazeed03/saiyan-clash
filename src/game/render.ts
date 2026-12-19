import { clamp, rand } from './constants';

/** Additive glowing energy sphere used for Spirit Bomb, charge cores and clash orbs. */
export function drawEnergyOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  core: string,
  time: number,
  power = 1
) {
  ctx.save();
  // Solid, saturated sphere body drawn in normal blend so the orb reads clearly
  // against a bright desert sky (additive-only orbs wash out to white).
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.34, r * 0.05, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.26, core);
  g.addColorStop(0.62, color);
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // Thin darker rim for definition.
  ctx.strokeStyle = hexA(color, 0.9);
  ctx.lineWidth = Math.max(1.5, r * 0.07);
  ctx.stroke();

  ctx.globalCompositeOperation = 'lighter';
  // Outer aura.
  const aura = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 2.9);
  aura.addColorStop(0, hexA(color, 0.5 * power));
  aura.addColorStop(0.4, hexA(color, 0.24 * power));
  aura.addColorStop(1, hexA(color, 0));
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.9, 0, Math.PI * 2);
  ctx.fill();
  // Inner highlight.
  const hl = ctx.createRadialGradient(x - r * 0.32, y - r * 0.36, 0, x - r * 0.32, y - r * 0.36, r * 0.75);
  hl.addColorStop(0, hexA('#ffffff', 0.7 * power));
  hl.addColorStop(1, hexA('#ffffff', 0));
  ctx.fillStyle = hl;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // Rotating energy arcs.
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a0 = time * (2.2 + i * 0.8) * (i % 2 === 0 ? 1 : -1) + i * 2.1;
    ctx.strokeStyle = hexA(core, 0.8 * power);
    ctx.lineWidth = Math.max(1.5, r * 0.075);
    ctx.beginPath();
    ctx.arc(x, y, r * (1.08 + i * 0.11), a0, a0 + 1.6 + i * 0.3);
    ctx.stroke();
  }
  // Orbiting sparks.
  for (let i = 0; i < 6; i++) {
    const a = time * (3.4 + i * 0.35) + i * 1.17;
    const rr = r * (1.35 + 0.22 * Math.sin(time * 5 + i));
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr * 0.9;
    ctx.fillStyle = hexA(core, 0.9 * power);
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.4, r * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  // Flickering rim.
  ctx.strokeStyle = `rgba(255,255,255,${0.7 * power})`;
  ctx.lineWidth = Math.max(1.5, r * 0.06);
  ctx.beginPath();
  ctx.arc(x, y, r * (0.96 + 0.035 * Math.sin(time * 18)), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Small Ki projectile. */
export function drawKiProjectile(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, core: string, dir: number, time: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // Tail gradient behind the orb.
  const tail = ctx.createLinearGradient(x, y, x - dir * 78, y);
  tail.addColorStop(0, hexA(color, 0.65));
  tail.addColorStop(0.4, hexA(color, 0.28));
  tail.addColorStop(1, hexA(color, 0));
  ctx.fillStyle = tail;
  ctx.beginPath();
  ctx.moveTo(x - dir * 64, y - 6);
  ctx.quadraticCurveTo(x - dir * 22, y - 17, x, y - 15);
  ctx.lineTo(x, y + 15);
  ctx.quadraticCurveTo(x - dir * 22, y + 17, x - dir * 64, y + 6);
  ctx.closePath();
  ctx.fill();
  drawEnergyOrb(ctx, x, y, 13 + Math.sin(time * 36) * 1.2, color, core, time, 1.05);
  // Speed streaks.
  ctx.strokeStyle = hexA(core, 0.7);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(x - dir * (20 + (i + 1) * 9), y + i * 7);
    ctx.lineTo(x - dir * (44 + (i + 1) * 12), y + i * 9);
    ctx.stroke();
  }
  ctx.restore();
}

/** Large Spirit Bomb projectile. */
export function drawSpiritProjectile(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, time: number) {
  drawEnergyOrb(ctx, x, y, radius, '#3fa9ff', '#e8fbff', time, 1.25);
  // Inner spiral rings.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const a = time * (1.7 + i * 0.5) + i * 1.6;
    const rr = radius * (1.16 + i * 0.16);
    ctx.strokeStyle = hexA(i % 2 ? '#9adfff' : '#ffffff', 0.42);
    ctx.lineWidth = 3.2 - i * 0.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(x, y, rr, rr * 0.55, a, 0, Math.PI * 1.25);
    ctx.stroke();
  }
  // Distortion halo.
  const halo = ctx.createRadialGradient(x, y, radius * 0.9, x, y, radius * 1.9);
  halo.addColorStop(0, 'rgba(130,220,255,0)');
  halo.addColorStop(0.55, 'rgba(130,220,255,0.2)');
  halo.addColorStop(0.7, 'rgba(220,248,255,0.32)');
  halo.addColorStop(0.8, 'rgba(130,220,255,0.1)');
  halo.addColorStop(1, 'rgba(130,220,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, radius * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function lightningPath(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, amp: number, seed: number) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  const segs = 7;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const n = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    const r = (n - Math.floor(n) - 0.5) * 2;
    ctx.lineTo(x0 + (x1 - x0) * t + r * amp * (i === segs - 1 ? 0.2 : 1), y0 + (y1 - y0) * t + r * amp * 0.25);
  }
  ctx.lineTo(x1, y1);
}

/**
 * Draws a massive energy beam from a muzzle. The caller is responsible for directional mirroring
 * (dir = +1 shoots right, -1 shoots left). length is in world units.
 */
export function drawBeam(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  dir: number,
  time: number,
  kind: 'galick' | 'final',
  length: number,
  thickness = 1,
  alpha = 1
) {
  if (length <= 1) return;
  const final = kind === 'final';
  const outer = (final ? 128 : 70) * thickness;
  const mid = (final ? 86 : 44) * thickness;
  const core = (final ? 38 : 18) * thickness;
  const cOuter = final ? '#ff9a00' : '#7a2cff';
  const cMid = final ? '#ffd84a' : '#b56cff';
  const cCore = '#ffffff';
  const pulse = 0.92 + 0.08 * Math.sin(time * 42);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(ox, oy);
  ctx.scale(dir, 1);

  // Saturated colour band under the additive glow keeps the beam clearly purple / gold.
  const tint = ctx.createLinearGradient(0, -outer * 0.5 * pulse, 0, outer * 0.5 * pulse);
  tint.addColorStop(0, hexA(cOuter, 0));
  tint.addColorStop(0.18, hexA(cOuter, 0.55));
  tint.addColorStop(0.5, hexA(cOuter, 0.88));
  tint.addColorStop(0.82, hexA(cOuter, 0.55));
  tint.addColorStop(1, hexA(cOuter, 0));
  ctx.fillStyle = tint;
  ctx.fillRect(0, -outer * 0.5 * pulse, length, outer * pulse);
  const tintMid = ctx.createLinearGradient(0, -mid * 0.3, 0, mid * 0.3);
  tintMid.addColorStop(0, hexA(cMid, 0));
  tintMid.addColorStop(0.5, hexA(cMid, 0.7));
  tintMid.addColorStop(1, hexA(cMid, 0));
  ctx.fillStyle = tintMid;
  ctx.fillRect(0, -mid * 0.3 * pulse, length, mid * 0.6 * pulse);
  ctx.globalCompositeOperation = 'lighter';

  // Wide soft glow body.
  const gOuter = ctx.createLinearGradient(0, -outer * 0.55, 0, outer * 0.55);
  gOuter.addColorStop(0, hexA(cOuter, 0));
  gOuter.addColorStop(0.28, hexA(cOuter, 0.38));
  gOuter.addColorStop(0.5, hexA(cOuter, 0.7));
  gOuter.addColorStop(0.72, hexA(cOuter, 0.38));
  gOuter.addColorStop(1, hexA(cOuter, 0));
  ctx.fillStyle = gOuter;
  ctx.fillRect(0, (-outer * 0.55 * pulse), length, outer * 1.1 * pulse);

  // Middle bright body with rippling edges.
  const gMid = ctx.createLinearGradient(0, -mid * 0.5, 0, mid * 0.5);
  gMid.addColorStop(0, hexA(cMid, 0));
  gMid.addColorStop(0.25, hexA(cMid, 0.8));
  gMid.addColorStop(0.5, hexA(cMid, 0.98));
  gMid.addColorStop(0.75, hexA(cMid, 0.8));
  gMid.addColorStop(1, hexA(cMid, 0));
  ctx.fillStyle = gMid;
  ctx.beginPath();
  ctx.moveTo(0, -mid * 0.42);
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    const x = (i / steps) * length;
    const wob = Math.sin(x * 0.03 - time * 38) * mid * 0.08;
    ctx.lineTo(x, -mid * 0.42 + wob);
  }
  for (let i = steps; i >= 1; i--) {
    const x = (i / steps) * length;
    const wob = Math.sin(x * 0.03 - time * 38 + 1.3) * mid * 0.08;
    ctx.lineTo(x, mid * 0.42 + wob);
  }
  ctx.lineTo(0, mid * 0.42);
  ctx.closePath();
  ctx.fill();

  // White-hot core.
  const gCore = ctx.createLinearGradient(0, -core * 0.5, 0, core * 0.5);
  gCore.addColorStop(0, 'rgba(255,255,255,0)');
  gCore.addColorStop(0.3, 'rgba(255,255,255,0.92)');
  gCore.addColorStop(0.5, '#ffffff');
  gCore.addColorStop(0.7, 'rgba(255,255,255,0.92)');
  gCore.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gCore;
  ctx.fillRect(0, -core * 0.5 * pulse, length, core * pulse);

  // Expanding shock rings along the beam.
  const ringGap = final ? 150 : 115;
  const ringCount = Math.floor(length / ringGap);
  for (let i = 1; i <= ringCount; i++) {
    const x = i * ringGap - ((time * (final ? 520 : 380)) % ringGap);
    if (x < 30 || x > length - 10) continue;
    const fade = 1 - x / length;
    ctx.strokeStyle = hexA(cMid, 0.35 + fade * 0.35);
    ctx.lineWidth = final ? 7 : 5;
    ctx.beginPath();
    ctx.ellipse(x, 0, 12 * thickness, outer * 0.46 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crackling energy bolts along the edges.
  ctx.lineCap = 'round';
  for (let i = 0; i < (final ? 3 : 2); i++) {
    const seed = i * 17.3 + Math.floor(time * 22) * 3.7;
    const y0 = (i % 2 === 0 ? -1 : 1) * outer * (0.22 + i * 0.1);
    const x0 = 20 + ((time * 900 + i * 190) % Math.max(80, length - 120));
    const x1 = Math.min(length - 5, x0 + (final ? 210 : 150));
    ctx.strokeStyle = hexA(cCore, 0.6);
    ctx.lineWidth = final ? 3.6 : 2.6;
    lightningPath(ctx, x0, y0, x1, y0 * 0.8, final ? 20 : 13, seed);
    ctx.stroke();
  }

  // Muzzle flare and radiating spikes.
  const flareR = (final ? 130 : 86) * thickness * (0.92 + 0.08 * Math.sin(time * 55));
  const flare = ctx.createRadialGradient(0, 0, 0, 0, 0, flareR);
  flare.addColorStop(0, 'rgba(255,255,255,0.98)');
  flare.addColorStop(0.25, hexA(cMid, 0.88));
  flare.addColorStop(0.55, hexA(cOuter, 0.42));
  flare.addColorStop(1, hexA(cOuter, 0));
  ctx.fillStyle = flare;
  ctx.beginPath();
  ctx.arc(0, 0, flareR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hexA(cCore, 0.85);
  ctx.lineWidth = final ? 5 : 3.5;
  for (let i = 0; i < (final ? 18 : 12); i++) {
    const a = (i / (final ? 18 : 12)) * Math.PI * 2 + time * 1.3;
    const r0 = flareR * 0.42;
    const r1 = flareR * (0.85 + 0.35 * Math.sin(i * 2.3 + time * 14));
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

export function hexA(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r},${g},${b},${clamp(alpha, 0, 1)})`;
}

/** Sparkly random bolts around a point for clash energy collisions. */
export function drawCollisionBurst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  time: number,
  colorA: string,
  colorB: string,
  intensity = 1
) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const r = radius * (0.92 + 0.08 * Math.sin(time * 30));
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.1);
  g.addColorStop(0, `rgba(255,255,255,${0.95 * intensity})`);
  g.addColorStop(0.22, hexA(colorB, 0.75 * intensity));
  g.addColorStop(0.52, hexA(colorA, 0.4 * intensity));
  g.addColorStop(1, hexA(colorA, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Jagged energy arcs shooting out of the collision.
  ctx.lineCap = 'round';
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + time * (i % 2 === 0 ? 1.4 : -1.1);
    const len = r * (1.15 + 0.55 * Math.abs(Math.sin(time * 9 + i * 1.9)));
    const col = i % 2 === 0 ? colorA : colorB;
    ctx.strokeStyle = hexA(col, 0.8 * intensity);
    ctx.lineWidth = Math.max(2.5, radius * 0.045);
    lightningPath(ctx, x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35, x + Math.cos(a) * len, y + Math.sin(a) * len, radius * 0.3, i * 3.1 + Math.floor(time * 18));
    ctx.stroke();
  }
  // White shock core.
  ctx.fillStyle = `rgba(255,255,255,${0.92 * intensity})`;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.34 * (0.9 + 0.1 * Math.sin(time * 40)), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Big stylized italic text with outline, used for READY / FIGHT / K.O. */
export function drawBanner(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  fillA: string,
  fillB: string,
  alpha = 1,
  scale = 1
) {
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.transform(1, 0, -0.16, 1, 0, 0);
  ctx.font = `900 ${size}px Impact, "Arial Black", "Franklin Gothic Heavy", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.14;
  ctx.strokeStyle = '#1a0a06';
  ctx.strokeText(text, 0, 0);
  ctx.lineWidth = size * 0.055;
  ctx.strokeStyle = '#ffe9a8';
  ctx.strokeText(text, 0, 0);
  const g = ctx.createLinearGradient(0, -size * 0.5, 0, size * 0.5);
  g.addColorStop(0, fillA);
  g.addColorStop(0.55, fillB);
  g.addColorStop(1, fillA);
  ctx.fillStyle = g;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}
