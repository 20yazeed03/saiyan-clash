import type { FighterState } from './types';
import { clamp } from './constants';

export function drawOrb(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.4, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

export function drawBeam(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, width: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
}

export function drawKiBolt(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  drawOrb(ctx, x, y, r, '#55d6ff');
}

export function drawSpiritBomb(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: number) {
  drawOrb(ctx, x, y, r, '#1f7dff');
  ctx.strokeStyle = 'rgba(170,230,255,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r + 6 + Math.sin(t * 6) * 4, 0, Math.PI * 2); ctx.stroke();
}

export function drawFighterShadow(ctx: CanvasRenderingContext2D, f: FighterState) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(f.x, 485, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
}
