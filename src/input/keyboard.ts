type Control = 'left' | 'right' | 'jump' | 'cling' | 'reset' | 'panel';

const KEYS: Record<string, Control> = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyJ: 'jump', KeyZ: 'jump',
  KeyK: 'cling', KeyX: 'cling',
  KeyR: 'reset',
  KeyT: 'panel',
};

/** Tracks the keys the game uses. Knows nothing of the DOM, so tests can drive it. */
export class Keyboard {
  private readonly down = new Set<string>();
  /** Pressed since the last `takePresses()`, even if already let go again. */
  private presses = new Set<Control>();
  private lastSide: 'left' | 'right' = 'right';

  /** Returns true if the game uses this key. */
  press(code: string, repeat = false): boolean {
    const control = KEYS[code];
    if (!control) return false;
    if (!repeat) {
      this.down.add(code);
      this.presses.add(control);
      if (control === 'left' || control === 'right') this.lastSide = control;
    }
    return true;
  }

  release(code: string) {
    this.down.delete(code);
  }

  releaseAll() {
    this.down.clear();
  }

  isHeld(control: Control): boolean {
    return [...this.down].some((code) => KEYS[code] === control);
  }

  /** With both directions held, the one pressed last wins, so quick reversals never stall. */
  get moveX(): -1 | 0 | 1 {
    const left = this.isHeld('left');
    const right = this.isHeld('right');
    if (left && right) return this.lastSide === 'left' ? -1 : 1;
    return left ? -1 : right ? 1 : 0;
  }

  takePresses(): ReadonlySet<Control> {
    const { presses } = this;
    this.presses = new Set();
    return presses;
  }
}
