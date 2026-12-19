import { ACTIONS, type Action } from './constants';

interface ButtonState {
  held: boolean;
  pressed: boolean;
  buffer: number;
  sources: Set<string>;
}

/**
 * Multi-touch safe input manager. Every finger (and every keyboard key) is its own source.
 * A button is held while at least one source is down. Press events are counted, so rapid mashing
 * during a clash is never lost between frames.
 */
export class InputManager {
  private buttons: Record<number, Record<Action, ButtonState>>;

  constructor() {
    this.buttons = {};
    for (const p of [0, 1]) {
      const set = {} as Record<Action, ButtonState>;
      for (const a of ACTIONS) {
        set[a] = { held: false, pressed: false, buffer: 0, sources: new Set() };
      }
      this.buttons[p] = set;
    }
  }

  press(player: number, action: Action, source = 'touch') {
    const b = this.buttons[player]?.[action];
    if (!b) return;
    const wasEmpty = b.sources.size === 0;
    b.sources.add(source);
    if (wasEmpty) {
      b.held = true;
      b.pressed = true;
      b.buffer += 1;
    }
  }

  release(player: number, action: Action, source = 'touch') {
    const b = this.buttons[player]?.[action];
    if (!b) return;
    b.sources.delete(source);
    if (b.sources.size === 0) b.held = false;
  }

  /** Release every source attached to a DOM element (used for pointercancel / lost capture). */
  releaseSource(player: number, action: Action, prefix: string) {
    const b = this.buttons[player]?.[action];
    if (!b) return;
    for (const src of [...b.sources]) {
      if (src.startsWith(prefix)) b.sources.delete(src);
    }
    if (b.sources.size === 0) b.held = false;
  }

  releaseAll() {
    for (const p of [0, 1]) {
      for (const a of ACTIONS) {
        const b = this.buttons[p][a];
        b.sources.clear();
        b.held = false;
      }
    }
  }

  releasePlayer(player: number) {
    for (const a of ACTIONS) {
      const b = this.buttons[player]?.[a];
      if (!b) continue;
      b.sources.clear();
      b.held = false;
    }
  }

  held(player: number, action: Action): boolean {
    return this.buttons[player]?.[action]?.held ?? false;
  }

  /** True once per fresh press. */
  consume(player: number, action: Action): boolean {
    const b = this.buttons[player]?.[action];
    if (!b) return false;
    const had = b.buffer > 0;
    b.buffer = 0;
    b.pressed = false;
    return had;
  }

  /** Number of fresh presses since last call (used by clash mashing). */
  consumePresses(player: number, action: Action): number {
    const b = this.buttons[player]?.[action];
    if (!b) return 0;
    const n = b.buffer;
    b.buffer = 0;
    b.pressed = false;
    return n;
  }

  peek(player: number, action: Action): boolean {
    return (this.buttons[player]?.[action]?.buffer ?? 0) > 0;
  }

  /** Clear unconsumed taps at the end of a simulation step. */
  endFrame() {
    for (const p of [0, 1]) {
      for (const a of ACTIONS) {
        const b = this.buttons[p][a];
        b.pressed = false;
        b.buffer = 0;
      }
    }
  }
}
