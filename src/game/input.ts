import type { Action, FighterId } from './types';

interface PressSource { player: FighterId; action: Action; source: string; }

export class InputManager {
  private held = new Map<string, boolean>();
  private pressed = new Map<string, number>(); // counted presses
  private sources = new Map<string, Set<string>>();

  private key(player: number, action: Action) { return `${player}:${action}`; }

  press(player: FighterId, action: Action, source: string) {
    const k = this.key(player, action);
    if (!this.sources.has(k)) this.sources.set(k, new Set());
    this.sources.get(k)!.add(source);
    this.held.set(k, true);
    if (action === 'punch') this.pressed.set(k, (this.pressed.get(k) ?? 0) + 1);
  }

  release(player: FighterId, action: Action, source: string) {
    const k = this.key(player, action);
    const s = this.sources.get(k);
    if (s) { s.delete(source); if (s.size === 0) this.held.set(k, false); }
  }

  releaseSource(player: FighterId, action: Action, source: string) { this.release(player, action, source); }

  releaseAll() {
    this.held.clear();
    this.sources.clear();
  }

  held(player: FighterId, action: Action) { return this.held.get(this.key(player, action)) ?? false; }

  consumePress(player: FighterId, action: Action): number {
    const k = this.key(player, action);
    const n = this.pressed.get(k) ?? 0;
    this.pressed.set(k, 0);
    return n;
  }

  pressCount(player: FighterId, action: Action) { return this.pressed.get(this.key(player, action)) ?? 0; }
}
