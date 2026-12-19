export class CharacterRenderer {
  constructor() {}
  render(ctx: CanvasRenderingContext2D, f: any) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.dir, 1);
    // body
    ctx.fillStyle = f.id === 0 ? '#ff7a1a' : '#ffffff';
    ctx.fillRect(-18, -90, 36, 70);
    // head
    ctx.fillStyle = '#f2c29b';
    ctx.beginPath(); ctx.arc(0, -100, 16, 0, Math.PI * 2); ctx.fill();
    // hair
    ctx.fillStyle = f.id === 0 ? '#1a1a1a' : '#1a1a1a';
    ctx.beginPath(); ctx.arc(0, -108, 18, Math.PI, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
