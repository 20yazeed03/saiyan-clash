p = 'src/game/game.ts'
s = open(p).read()
old = "        const a = clamp(this.koTimer / 0.12, 0, 1);\n        drawBanner(ctx, 'TIME UP'"
new = "        const a = clamp(this.koTimer / 0.12, 0, 1);\n        const sc = 1.0 + 0.06 * easeOut(clamp(this.koTimer / 0.3, 0, 1));\n        drawBanner(ctx, 'TIME UP'"
if old in s and new not in s:
    open(p, 'w').write(s.replace(old, new, 1))
