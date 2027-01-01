/** Length of one simulation step in seconds. */
export const STEP = 1 / 120;

/** Longest frame that still counts in full. Anything longer (a tab switch, a hitch) is dropped, not caught up. */
const MAX_FRAME = 1 / 20;

interface Advance {
  /** Whole steps to simulate this frame. */
  steps: number;
  /** How far between the last two steps to draw, from 0 to 1. */
  blend: number;
}

/** Turns uneven frame times into fixed steps, so movement feels the same on any display. */
export class StepClock {
  private pending = 0;

  advance(frameSeconds: number): Advance {
    this.pending += Math.min(MAX_FRAME, Math.max(0, frameSeconds));
    // The epsilon keeps rounding from turning an even frame into one step too few and the next into one too many.
    const steps = Math.floor(this.pending / STEP + 1e-6);
    this.pending = Math.max(0, this.pending - steps * STEP);
    return { steps, blend: this.pending / STEP };
  }
}
