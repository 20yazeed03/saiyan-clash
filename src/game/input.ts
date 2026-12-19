import { ACTIONS, type Action } from './constants';

interface ButtonState { held: boolean; pressed: boolean; buffer: number; sources: Set<string>; }

export class InputManager {
  private buttons: Record<number, Record<Action, ButtonState>>;
  constructor() {
    this.buttons = {};
    for (const p of [0, 1]) {
      const set = {} as Record<Action, ButtonState>;
      for (const a of ACTIONS) set[a] = { held: false, pressed: false, buffer: 0, sources: new Set() };
      this.buttons[p] = set;
    }
  }
  press(player: number, action: Action, source = 'touch') {
    const b = this.buttons[player]?.[action]; if (!b) return;
    const wasEmpty = b.sources.size === 0; b.sources.add(source);
    if (wasEmpty) { b.held = true; b.pressed = true; b.buffer += 1; }
  }
  release(player: number, action: Action, source = 'touch') {
    const b = this.buttons[player]?.[action]; if (!b) return; b.sources.delete(source); if (b.sources.size === 0) b.held = false;
  }
  releaseSource(player: number, action: Action, prefix: string) {
    const b = this.buttons[player]?.[action]; if (!b) return;
    for (const src of [...b.sources]) if (src.startsWith(prefix)) b.sources.delete(src);
    if (b.sources.size === 0) b.held = false;
  }
  releaseAll() {
    for (const p of [0, 1]) for (const a of ACTIONS) { const b = this.buttons[p][a]; b.sources.clear(); b.held = false; }
  }
  releasePlayer(player: number) {
    for (const a of ACTIONS) { const b = this.buttons[player]?.[a]; if (!b) continue; b.sources.clear(); b.held = false; }
  }
  held(player: number, action: Action): boolean { return this.buttons[player]?.[action]?.held ?? false; }
  consume(player: number, action: Action): boolean {
    const b = this.buttons[player]?.[action]; if (!b) return false; const had = b.buffer > 0; b.buffer = 0; b.pressed = false; return had;
  }
  consumePresses(player: number, action: Action): number {
    const b = this.buttons[player]?.[action]; if (!b) return 0; const n = b.buffer; b.buffer = 0; b.pressed = false; return n;
  }
  peek(player: number, action: Action): boolean { return (this.buttons[player]?.[action]?.buffer ?? 0) > 0; }
  endFrame() {
    for (const p of [0, 1]) for (const a of ACTIONS) { const b = this.buttons[p][a]; b.pressed = false; b.buffer = 0; }
  }
}
