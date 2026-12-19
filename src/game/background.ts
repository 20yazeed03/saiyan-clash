import { GROUND_Y, LOGICAL_H, WORLD_MAX, WORLD_MIN, clamp, rand } from './constants';

export interface CameraView {
  x: number; // world x at view centre
  y: number; // world y at view centre
  zoom: number;
  lift: number;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let bgImage: HTMLImageElement | null = null;
let backgroundReady = false;

export function preloadBackground(): Promise<void> {
  return new Promise((resolve) => {
    if (bgImage && backgroundReady) {
      resolve();
      return;
    }
    const img = new Image();
    img.onload = () => {
      bgImage = img;
      backgroundReady = true;
      resolve();
    };
    img.onerror = () => resolve();
    img.src = './assets/desert-bg.png';
    bgImage = img;
  });
}

export function preloadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/* ------------------------------------------------------------------ */
/*  Procedural parallax rock layers (cached offscreen)                 */
/* ------------------------------------------------------------------ */

const MID_PERIOD = 1500;
const NEAR_PERIOD = 1700;
let midLayer: HTMLCanvasElement | null = null;
let nearLayer: HTMLCanvasElement | null = null;

function rockColumnPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  w: number,
  h: number,
  topW: number,
  rng: () => number,
  lean = 0
) {
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  const steps = 5;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = baseY - h * t;
    const half = (w * (1 - t) + topW * t) / 2;
    const cx = x + lean * t + (rng() - 0.5) * w * 0.06 * (i === 0 || i === steps ? 0 : 1);
    // Stepped terraces on the way up.
    const ledge = i === 2 ? w * 0.1 : i === 4 ? w * 0.05 : 0;
    left.push([cx - half - ledge, y]);
    right.push([cx + half + ledge, y]);
  }
  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < left.length; i++) ctx.lineTo(left[i][0], left[i][1]);
  ctx.lineTo(left[steps][0] + topW * 0.08, left[steps][1] - h * 0.045);
  ctx.quadraticCurveTo(x + lean, left[steps][1] - h * 0.085, right[steps][0] - topW * 0.08, right[steps][1] - h * 0.045);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
}

function paintPillar(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  w: number,
  h: number,
  rng: () => number,
  palette: { lit: string; mid: string; dark: string; line: string },
  lean = 0
) {
  ctx.save();
  rockColumnPath(ctx, x, baseY, w, h, w * (0.52 + rng() * 0.16), rng, lean);
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, palette.lit);
  g.addColorStop(0.42, palette.mid);
  g.addColorStop(1, palette.dark);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.clip();
  // Horizontal strata.
  for (let i = 0; i < 8; i++) {
    const y = baseY - h * (0.08 + rng() * 0.82);
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.bezierCurveTo(x - w * 0.3, y + (rng() - 0.5) * 12, x + w * 0.3, y + (rng() - 0.5) * 12, x + w, y + (rng() - 0.5) * 8);
    ctx.strokeStyle = i % 2 ? 'rgba(65,35,20,0.22)' : 'rgba(255,205,150,0.16)';
    ctx.lineWidth = 2 + rng() * 3;
    ctx.stroke();
  }
  // Vertical lit face and shadow face.
  const lw = w * 0.17;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.34, baseY - h * 0.02);
  ctx.lineTo(x - w * 0.24 + lean * 0.4, baseY - h * 0.72);
  ctx.lineTo(x - w * 0.05 + lean * 0.5, baseY - h * 0.72);
  ctx.lineTo(x - w * 0.13, baseY - h * 0.02);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,214,158,0.2)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + w * 0.26, baseY - h * 0.02);
  ctx.lineTo(x + w * 0.2 + lean * 0.6, baseY - h * 0.8);
  ctx.lineTo(x + w * 0.42 + lean * 0.6, baseY - h * 0.8);
  ctx.lineTo(x + w * 0.5, baseY - h * 0.02);
  ctx.closePath();
  ctx.fillStyle = 'rgba(55,28,22,0.24)';
  ctx.fill();
  // Cracks.
  ctx.strokeStyle = 'rgba(50,26,18,0.42)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 3; i++) {
    const sx = x + (rng() - 0.5) * w * 0.4;
    const sy = baseY - h * (0.2 + rng() * 0.5);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (rng() - 0.5) * 22 + lean * 0.02, sy - 28 - rng() * 24);
    ctx.lineTo(sx + (rng() - 0.5) * 30 + lean * 0.02, sy - 54 - rng() * 20);
    ctx.stroke();
  }
  ctx.restore();
  // Top cap highlight.
  ctx.beginPath();
  ctx.ellipse(x + lean, baseY - h - h * 0.008, w * 0.22, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = palette.lit;
  ctx.globalAlpha = 0.7;
  ctx.fill();
  ctx.globalAlpha = 1;
}

function buildLayers() {
  const dpr = 1;
  // Mid layer: sandstone pillars against the sky.
  const mid = document.createElement('canvas');
  mid.width = MID_PERIOD * dpr;
  mid.height = LOGICAL_H;
  const mc = mid.getContext('2d')!;
  const rng1 = mulberry32(1337);
  const midPalette = { lit: '#e0a36d', mid: '#bd7b50', dark: '#8a5539', line: 'rgba(84,46,30,0.75)' };
  paintPillar(mc, 170, 438, 170, 265, rng1, midPalette, 22);
  paintPillar(mc, 420, 438, 86, 190, rng1, midPalette, 10);
  paintPillar(mc, 700, 438, 230, 330, rng1, midPalette, -24);
  paintPillar(mc, 980, 438, 80, 160, rng1, midPalette, 8);
  paintPillar(mc, 1200, 438, 200, 285, rng1, midPalette, 16);
  // A few far, hazy spires.
  mc.globalAlpha = 0.55;
  paintPillar(mc, 560, 432, 70, 130, rng1, { lit: '#d9a27c', mid: '#bb8466', dark: '#96644f', line: 'rgba(93,57,45,0.55)' }, 4);
  paintPillar(mc, 840, 432, 58, 120, rng1, { lit: '#d9a27c', mid: '#bb8466', dark: '#96644f', line: 'rgba(93,57,45,0.55)' }, -2);
  paintPillar(mc, 1380, 432, 62, 140, rng1, { lit: '#d9a27c', mid: '#bb8466', dark: '#96644f', line: 'rgba(93,57,45,0.55)' }, 3);
  mc.globalAlpha = 1;
  midLayer = mid;

  // Near layer: bigger, richer cliffs and broken arches closer to the arena.
  const near = document.createElement('canvas');
  near.width = NEAR_PERIOD;
  near.height = LOGICAL_H;
  const nc = near.getContext('2d')!;
  const rng2 = mulberry32(90210);
  const nearPalette = { lit: '#d08a55', mid: '#9f603c', dark: '#683c2a', line: 'rgba(48,25,16,0.85)' };
  paintPillar(nc, 210, 468, 300, 230, rng2, nearPalette, 34);
  paintPillar(nc, 1250, 468, 360, 275, rng2, nearPalette, -30);
  paintPillar(nc, 1490, 468, 120, 150, rng2, nearPalette, 10);
  // Small boulders at the base.
  for (let i = 0; i < 9; i++) {
    const bx = rng2() * NEAR_PERIOD;
    const br = 14 + rng2() * 26;
    nc.beginPath();
    nc.moveTo(bx - br, 466);
    nc.lineTo(bx - br * 0.75, 466 - br * 0.8);
    nc.lineTo(bx - br * 0.1, 466 - br * 1.15);
    nc.lineTo(bx + br * 0.8, 466 - br * 0.65);
    nc.lineTo(bx + br, 466);
    nc.closePath();
    nc.fillStyle = '#8a573c';
    nc.fill();
    nc.strokeStyle = 'rgba(48,25,16,0.8)';
    nc.lineWidth = 2;
    nc.stroke();
    nc.beginPath();
    nc.moveTo(bx - br * 0.55, 466 - br * 0.65);
    nc.lineTo(bx - br * 0.15, 466 - br * 1.0);
    nc.lineTo(bx + br * 0.15, 466 - br * 0.9);
    nc.strokeStyle = 'rgba(240,175,115,0.4)';
    nc.lineWidth = 3;
    nc.stroke();
  }
  nearLayer = near;
}

/* ------------------------------------------------------------------ */
/*  Ground decoration (deterministic world-space list)                 */
/* ------------------------------------------------------------------ */

interface GroundDetail {
  kind: 'rock' | 'pebble' | 'crack' | 'tuft';
  x: number;
  y: number;
  s: number;
  seed: number;
}

let groundDetails: GroundDetail[] | null = null;

function buildGroundDetails() {
  const rng = mulberry32(777);
  const list: GroundDetail[] = [];
  for (let x = WORLD_MIN - 200; x < WORLD_MAX + 250; x += 34 + rng() * 46) {
    const pick = rng();
    const y = 404 + rng() * 105;
    if (pick < 44) list.push({ kind: 'rock', x, y: 404 + rng() * 20, s: 9 + rng() * 18, seed: rng() * 1000 });
    else if (pick < 70) list.push({ kind: 'pebble', x, y, s: 2.5 + rng() * 5, seed: rng() * 1000 });
    else if (pick < 84) list.push({ kind: 'crack', x, y: 410 + rng() * 70, s: 22 + rng() * 34, seed: rng() * 1000 });
    else list.push({ kind: 'tuft', x, y: 405 + rng() * 24, s: 6 + rng() * 8, seed: rng() * 1000 });
  }
  groundDetails = list;
}

/* ------------------------------------------------------------------ */
/*  Public drawing API                                                 */
/* ------------------------------------------------------------------ */

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  cam: CameraView,
  viewW: number,
  time: number
) {
  if (!midLayer || !nearLayer) buildLayers();
  if (!groundDetails) buildGroundDetails();

  // Sky painting (slow parallax + subtle breathing glow).
  const img = bgImage;
  const imgW = img?.naturalWidth || 1392;
  const imgH = img?.naturalHeight || 752;
  const scale = Math.max((viewW * 1.1) / imgW, (LOGICAL_H * 1.08) / imgH);
  const dw = imgW * scale;
  const dh = imgH * scale;
  const drift = clamp((cam.x - 1600) * 0.035, -70, 70);
  const liftShift = cam.lift * 0.28;
  if (backgroundReady && img) {
    ctx.drawImage(img, (viewW - dw) / 2 - drift, (LOGICAL_H - dh) / 2 + 16 + liftShift, dw, dh);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    g.addColorStop(0, '#2c7c8f');
    g.addColorStop(0.55, '#f0b27a');
    g.addColorStop(1, '#c97b42');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, LOGICAL_H);
  }

  // Warm atmospheric wash and sun bloom.
  const wash = ctx.createLinearGradient(0, 120, 0, 440);
  wash.addColorStop(0, 'rgba(255,205,130,0.0)');
  wash.addColorStop(0.65, 'rgba(255,196,120,0.12)');
  wash.addColorStop(1, 'rgba(255,176,100,0.34)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, viewW, LOGICAL_H);

  const sunX = viewW * 0.68 - drift * 0.35;
  const sun = ctx.createRadialGradient(sunX, 150, 10, sunX, 150, 300);
  sun.addColorStop(0, 'rgba(255,247,210,0.55)');
  sun.addColorStop(0.25, 'rgba(255,217,150,0.26)');
  sun.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(sunX - 300, 0, 600, 460);

  // Drifting dust motes in the air.
  ctx.save();
  for (let i = 0; i < 18; i++) {
    const seed = i * 97.13;
    const px = ((i * 173.7 - cam.x * 0.12 + Math.sin(time * 0.25 + seed) * 30) % (viewW + 80) + viewW + 80) % (viewW + 80) - 40;
    const py = 170 + ((i * 53.3 + time * (6 + (i % 5) * 2.5)) % 250);
    const a = 0.08 + 0.08 * Math.sin(time * 1.3 + i);
    ctx.fillStyle = `rgba(255,231,190,${Math.max(0, a)})`;
    ctx.beginPath();
    ctx.arc(px, py, 1.2 + (i % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Parallax layers.
  const midOff = -(((cam.x - 1600) * 0.42) % MID_PERIOD);
  const nearOff = -(((cam.x - 1600) * 0.68) % NEAR_PERIOD);
  const layerY = liftShift * 0.7;
  ctx.save();
  ctx.globalAlpha = 0.9;
  for (let x = midOff - MID_PERIOD; x < viewW + 20; x += MID_PERIOD) {
    ctx.drawImage(midLayer!, x, 0 + layerY);
  }
  ctx.restore();

  // Low haze between the layers gives depth.
  const haze = ctx.createLinearGradient(0, 250, 0, 430);
  haze.addColorStop(0, 'rgba(244,186,124,0)');
  haze.addColorStop(0.7, 'rgba(244,186,124,0.34)');
  haze.addColorStop(1, 'rgba(244,186,124,0.6)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 250, viewW, 190);

  ctx.save();
  for (let x = nearOff - NEAR_PERIOD; x < viewW + 20; x += NEAR_PERIOD) {
    ctx.drawImage(nearLayer!, x, 0 + layerY * 1.35);
  }
  ctx.restore();

  // Soft glow at the horizon line to blend the painting into the ground.
  const horizon = ctx.createLinearGradient(0, 345, 0, 430);
  horizon.addColorStop(0, 'rgba(255,196,126,0)');
  horizon.addColorStop(0.55, 'rgba(255,184,112,0.25)');
  horizon.addColorStop(1, 'rgba(255,172,100,0.5)');
  ctx.fillStyle = horizon;
  ctx.fillRect(0, 345, viewW, 90);
}

/** Draws the arena ground in world coordinates. Call inside the camera transform. */
export function drawGround(ctx: CanvasRenderingContext2D, cam: CameraView, viewW: number, time: number) {
  if (!groundDetails) buildGroundDetails();
  const halfView = viewW / (2 * cam.zoom);
  const left = cam.x - halfView - 120;
  const right = cam.x + halfView + 120;
  const bottom = cam.y + LOGICAL_H / (2 * cam.zoom) + 60;

  // Sand plane.
  const g = ctx.createLinearGradient(0, 394, 0, 640);
  g.addColorStop(0, '#e6ad70');
  g.addColorStop(0.16, '#d6955b');
  g.addColorStop(0.45, '#bf7746');
  g.addColorStop(1, '#8e5433');
  ctx.fillStyle = g;
  ctx.fillRect(left, 396, right - left, Math.max(80, bottom - 396));

  // Top glow where the sand meets the horizon.
  const top = ctx.createLinearGradient(0, 396, 0, 434);
  top.addColorStop(0, 'rgba(255,216,156,0.72)');
  top.addColorStop(0.5, 'rgba(255,193,122,0.22)');
  top.addColorStop(1, 'rgba(255,180,110,0)');
  ctx.fillStyle = top;
  ctx.fillRect(left, 396, right - left, 40);

  // Broad perspective bands: darker wind-swept sand.
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const y = 418 + i * 34 + (i % 2) * 8;
    ctx.beginPath();
    for (let x = left; x <= right + 60; x += 60) {
      const yy = y + Math.sin(x * 0.008 + i * 1.7 + time * 0.05) * 5 + Math.sin(x * 0.021 + i) * 2;
      if (x === left) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,213,152,0.16)' : 'rgba(96,50,28,0.14)';
    ctx.lineWidth = 7 + i * 2;
    ctx.stroke();
  }
  ctx.restore();

  // Battle ring: two huge faint torus marks worn into the desert floor.
  for (const cx of [1600]) {
    ctx.save();
    ctx.strokeStyle = 'rgba(88,45,25,0.2)';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.ellipse(cx, 498, 760, 86, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,210,150,0.13)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.ellipse(cx, 493, 760, 86, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Rocks, pebbles, cracks and dry tufts.
  for (const d of groundDetails!) {
    if (d.x < left - 60 || d.x > right + 60) continue;
    if (d.kind === 'rock') {
      const rng = mulberry32(d.seed * 1000 + 7);
      const s = d.s;
      ctx.save();
      ctx.fillStyle = 'rgba(63,32,18,0.22)';
      ctx.beginPath();
      ctx.ellipse(d.x + s * 0.35, d.y + s * 0.32, s * 1.25, s * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(d.x - s, d.y + s * 0.3);
      ctx.lineTo(d.x - s * 0.72, d.y - s * 0.45 - rng() * s * 0.3);
      ctx.lineTo(d.x - s * 0.1, d.y - s * 0.82);
      ctx.lineTo(d.x + s * 0.66, d.y - s * 0.4);
      ctx.lineTo(d.x + s, d.y + s * 0.25);
      ctx.closePath();
      const rg = ctx.createLinearGradient(d.x - s, d.y - s, d.x + s, d.y + s);
      rg.addColorStop(0, '#d49a66');
      rg.addColorStop(0.55, '#a56a45');
      rg.addColorStop(1, '#74452e');
      ctx.fillStyle = rg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(61,32,18,0.75)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(d.x - s * 0.66, d.y - s * 0.38);
      ctx.lineTo(d.x - s * 0.1, d.y - s * 0.7);
      ctx.lineTo(d.x + s * 0.2, d.y - s * 0.5);
      ctx.strokeStyle = 'rgba(255,222,170,0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    } else if (d.kind === 'pebble') {
      ctx.fillStyle = d.seed % 2 > 1 ? '#7c4a30' : '#b57a4e';
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, d.s * 1.3, d.s * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,220,165,0.35)';
      ctx.beginPath();
      ctx.ellipse(d.x - d.s * 0.3, d.y - d.s * 0.22, d.s * 0.55, d.s * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (d.kind === 'crack') {
      const rng = mulberry32(d.seed * 999 + 3);
      ctx.beginPath();
      ctx.moveTo(d.x - d.s, d.y);
      ctx.lineTo(d.x - d.s * 0.35, d.y + 3 + rng() * 4);
      ctx.lineTo(d.x - d.s * 0.05, d.y + rng() * 4);
      ctx.lineTo(d.x + d.s * 0.4, d.y + 5 + rng() * 3);
      ctx.lineTo(d.x + d.s, d.y + rng() * 5);
      ctx.strokeStyle = 'rgba(82,42,24,0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(d.x - d.s * 0.2, d.y + 5);
      ctx.lineTo(d.x - d.s * 0.45, d.y + 11);
      ctx.stroke();
    } else {
      // Dry desert tufts.
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.strokeStyle = 'rgba(98,83,36,0.72)';
      ctx.lineWidth = 1.7;
      ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(i * 3, -d.s * 0.5, i * d.s * 0.42, -d.s);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Arena edge marker stones (visual bounds).
  for (const ex of [WORLD_MIN - 70, WORLD_MAX + 70]) {
    for (let i = 0; i < 5; i++) {
      const bx = ex + (i - 2) * 26;
      const s = 16 + (i % 2) * 9;
      ctx.beginPath();
      ctx.moveTo(bx - s, 420);
      ctx.lineTo(bx - s * 0.5, 420 - s * 1.5);
      ctx.lineTo(bx + s * 0.2, 420 - s * 1.9);
      ctx.lineTo(bx + s, 420 - s * 0.7);
      ctx.lineTo(bx + s * 1.1, 420);
      ctx.closePath();
      ctx.fillStyle = '#8b573a';
      ctx.fill();
      ctx.strokeStyle = 'rgba(50,26,16,0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

/** Screen-space foreground: vignette, dust streaks and subtle framing. */
export function drawForeground(ctx: CanvasRenderingContext2D, viewW: number, viewH: number, time: number) {
  // Drifting wind-blown sand near the bottom edge.
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const y = viewH - 34 - (i * 37) % 90;
    const x = ((i * 231 + time * (70 + i * 14)) % (viewW + 260)) - 130;
    const len = 120 + (i % 4) * 46;
    const g = ctx.createLinearGradient(x, y, x + len, y);
    g.addColorStop(0, 'rgba(255,225,180,0)');
    g.addColorStop(0.5, `rgba(255,225,180,${0.1 + (i % 3) * 0.035})`);
    g.addColorStop(1, 'rgba(255,225,180,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 3 + (i % 3) * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y - 5, x + len, y);
    ctx.stroke();
  }
  ctx.restore();

  // Vignette.
  const vg = ctx.createRadialGradient(viewW * 0.5, viewH * 0.52, viewH * 0.28, viewW * 0.5, viewH * 0.52, Math.max(viewW, viewH) * 0.72);
  vg.addColorStop(0, 'rgba(8,6,16,0)');
  vg.addColorStop(0.72, 'rgba(8,6,16,0.12)');
  vg.addColorStop(1, 'rgba(8,6,16,0.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, viewW, viewH);
}
