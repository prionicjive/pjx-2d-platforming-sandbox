import { describe, expect, it } from 'vitest';
import { STEP, StepClock } from './step-clock';

describe('StepClock', () => {
  it.each([30, 60, 120, 144, 240])('runs one second of steps at %i Hz', (hz) => {
    const clock = new StepClock();
    let steps = 0;
    for (let i = 0; i < hz; i++) steps += clock.advance(1 / hz).steps;
    expect(Math.abs(steps - 1 / STEP)).toBeLessThanOrEqual(1);
  });

  it('drops a long hitch instead of catching up', () => {
    expect(new StepClock().advance(5).steps).toBe(6);
  });
});
