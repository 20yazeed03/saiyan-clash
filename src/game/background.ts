export class Background {
  constructor() {}
  update(dt: number) {}
  render(ctx: CanvasRenderingContext2D, camX: number, camY: number, w: number, h: number) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1a2a5c');
    g.addColorStop(0.5, '#d9a066');
    g.addColorStop(1, '#6b3a1a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect((i * 180 - camX * 0.3) % w, 200, 120, 200);
    }
  }
}
