/** Distances are in tiles and times in seconds. */
interface Setting {
  label: string;
  group: string;
  min: number;
  max: number;
  step: number;
}

/** Every number that shapes the movement, in the order that the tuning panel shows them. */
export const SETTINGS = {
  runSpeed: { group: 'Run', label: 'Top speed', min: 4, max: 20, step: 0.25 },
  groundAccel: { group: 'Run', label: 'Speeding up', min: 10, max: 300, step: 5 },
  groundStop: { group: 'Run', label: 'Stopping', min: 10, max: 300, step: 5 },
  groundTurn: { group: 'Run', label: 'Turning around', min: 10, max: 400, step: 5 },
  airAccel: { group: 'Run', label: 'Steering in the air', min: 5, max: 300, step: 5 },
  airStop: { group: 'Run', label: 'Stopping in the air', min: 0, max: 300, step: 5 },

  jumpHeight: { group: 'Jump', label: 'Jump height', min: 1, max: 8, step: 0.1 },
  timeToApex: { group: 'Jump', label: 'Time to the top', min: 0.15, max: 0.8, step: 0.01 },
  airJumpHeight: { group: 'Jump', label: 'Double jump height', min: 0.5, max: 8, step: 0.1 },
  airJumps: { group: 'Jump', label: 'Extra jumps in the air', min: 0, max: 3, step: 1 },
  jumpCut: { group: 'Jump', label: 'Cut when let go (× gravity)', min: 1, max: 8, step: 0.1 },
  hangSpeed: { group: 'Jump', label: 'Hang at the top: how long', min: 0, max: 8, step: 0.25 },
  hangGravity: { group: 'Jump', label: 'Hang at the top (× gravity)', min: 0.2, max: 1, step: 0.05 },

  fallGravity: { group: 'Fall', label: 'Falling (× gravity)', min: 0.5, max: 4, step: 0.05 },
  maxFallSpeed: { group: 'Fall', label: 'Top fall speed', min: 8, max: 40, step: 0.5 },

  slideSpeed: { group: 'Wall', label: 'Slide speed', min: 0.5, max: 15, step: 0.25 },
  slideGrip: { group: 'Wall', label: 'Braking into a slide', min: 20, max: 400, step: 10 },
  wallJumpHeight: { group: 'Wall', label: 'Wall jump height', min: 1, max: 8, step: 0.1 },
  wallJumpPush: { group: 'Wall', label: 'Wall jump push', min: 2, max: 20, step: 0.25 },
  wallJumpLock: { group: 'Wall', label: 'Push lasts at least', min: 0, max: 0.4, step: 0.01 },

  coyoteTime: { group: 'Forgiveness', label: 'Late jump off a ledge', min: 0, max: 0.3, step: 0.01 },
  jumpBuffer: { group: 'Forgiveness', label: 'Early jump before landing', min: 0, max: 0.3, step: 0.01 },
  wallGrace: { group: 'Forgiveness', label: 'Late jump off a wall', min: 0, max: 0.3, step: 0.01 },
  wallReach: { group: 'Forgiveness', label: 'Wall jump reach', min: 0.02, max: 0.8, step: 0.02 },
  cornerNudge: { group: 'Forgiveness', label: 'Slip past ceiling corners', min: 0, max: 0.5, step: 0.05 },
} as const satisfies Record<string, Setting>;

export type SettingName = keyof typeof SETTINGS;
export type Tuning = Record<SettingName, number>;

export const SETTING_NAMES = Object.keys(SETTINGS) as SettingName[];

const START: Tuning = {
  runSpeed: 11, groundAccel: 110, groundStop: 130, groundTurn: 200, airAccel: 85, airStop: 50,
  jumpHeight: 3.6, timeToApex: 0.36, airJumpHeight: 2.8, airJumps: 1, jumpCut: 3, hangSpeed: 3, hangGravity: 0.6,
  fallGravity: 1.5, maxFallSpeed: 22,
  slideSpeed: 4, slideGrip: 120, wallJumpHeight: 3.2, wallJumpPush: 11, wallJumpLock: 0.14,
  coyoteTime: 0.1, jumpBuffer: 0.12, wallGrace: 0.1, wallReach: 0.24, cornerNudge: 0.3,
};

export const DEFAULT_PRESET = 'Starting point';

/** Presets that ship with the game. The two extremes are there to compare against. */
export const BUILT_IN_PRESETS: Readonly<Record<string, Tuning>> = {
  [DEFAULT_PRESET]: START,
  'Snappy extreme': {
    ...START,
    runSpeed: 10.5, groundAccel: 220, groundStop: 260, groundTurn: 340, airAccel: 180, airStop: 130,
    jumpHeight: 3.4, timeToApex: 0.3, jumpCut: 4.5, fallGravity: 1.7, maxFallSpeed: 25, wallJumpLock: 0.11,
  },
  'Momentum extreme': {
    ...START,
    runSpeed: 12.5, groundAccel: 30, groundStop: 30, groundTurn: 65, airAccel: 30, airStop: 5,
    jumpHeight: 4.2, timeToApex: 0.46, jumpCut: 2.2, hangSpeed: 2, fallGravity: 1.3, maxFallSpeed: 19, wallJumpLock: 0.2,
  },
};

/** Keeps the numbers that make sense and fills the rest in, so files from older builds still load. */
export function cleanTuning(data: unknown): Tuning {
  const given = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  const entries = SETTING_NAMES.map((name) => {
    const { min, max } = SETTINGS[name];
    const value = given[name];
    return [name, typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : START[name]];
  });
  return Object.fromEntries(entries) as Tuning;
}
