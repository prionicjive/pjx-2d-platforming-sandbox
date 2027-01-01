import { describe, expect, it } from 'vitest';
import { Controls } from './controls';
import type { Pad } from './gamepad';

const pad = ({ stick = 0, down = [] as number[], mapping = 'standard' } = {}): Pad => ({
  mapping,
  axes: [stick, 0],
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })),
});

describe('Controls', () => {
  it('counts a held jump button as one press', () => {
    const controls = new Controls();
    controls.update([pad({ down: [0] })]);
    expect(controls.takeStep()).toMatchObject({ jumpPressed: true, jumpHeld: true });
    controls.update([pad({ down: [0] })]);
    expect(controls.takeStep()).toMatchObject({ jumpPressed: false, jumpHeld: true });
  });

  it('keeps a jump press until a step runs', () => {
    const controls = new Controls();
    controls.update([pad({ down: [0] })]);
    controls.update([pad()]);
    expect(controls.takeStep().jumpPressed).toBe(true);
  });

  it('sees a key tapped between two frames', () => {
    const controls = new Controls();
    controls.keyboard.press('Space');
    controls.keyboard.release('Space');
    controls.update([]);
    expect(controls.takeStep()).toMatchObject({ jumpPressed: true, jumpHeld: false });
  });

  it('ignores a worn stick, and reaches full speed before the rim', () => {
    const controls = new Controls();
    const lean = (stick: number) => (controls.update([pad({ stick })]), controls.takeStep().moveX);
    expect([lean(0.15), lean(-0.85)]).toEqual([0, -1]);
  });

  it('follows the direction pressed last, then falls back to the one still held', () => {
    const { keyboard } = new Controls();
    keyboard.press('KeyA');
    keyboard.press('KeyD');
    expect(keyboard.moveX).toBe(1);
    keyboard.release('KeyD');
    expect(keyboard.moveX).toBe(-1);
  });

  it('reads the controller in use, skipping idle and unknown ones', () => {
    const controls = new Controls();
    controls.update([null, pad({ stick: 1, mapping: '' }), pad(), pad({ stick: -1, down: [7] })]);
    expect(controls.takeStep()).toMatchObject({ moveX: -1, clingHeld: true });
  });

  it('reports a command once per press', () => {
    const controls = new Controls();
    expect(controls.update([pad({ down: [5, 9] })])).toEqual(['panel', 'nextPreset']);
    expect(controls.update([pad({ down: [5, 9] })])).toEqual([]);
  });
});
