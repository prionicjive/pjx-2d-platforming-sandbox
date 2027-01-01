import { describe, expect, it } from 'vitest';
import { STEP } from '../core/step-clock';
import { parseLevel } from '../level/level';
import { BODY, Player, PlayerEvent, PlayerInput } from './player';
import { BUILT_IN_PRESETS, DEFAULT_PRESET, SETTINGS, Tuning } from './tuning';

const TUNING = BUILT_IN_PRESETS[DEFAULT_PRESET]!;
const IDLE: PlayerInput = { moveX: 0, jumpPressed: false, jumpHeld: false, clingHeld: false };
const LEFT = { moveX: -1 };
const RIGHT = { moveX: 1 };
const HOLD = { jumpHeld: true };
const CLING = { clingHeld: true };

/** A room 20 wide and 16 high with the floor at y = 15. `boxes` are [left, top, right, bottom] tiles to fill. */
function setUp({ x = 10, y = 15, boxes = [] as number[][], tuning = {} as Partial<Tuning> } = {}) {
  const rows = Array.from({ length: 16 }, (_, row) =>
    Array.from({ length: 20 }, (_, column) =>
      row === 15 || boxes.some(([l, t, r, b]) => column >= l! && column <= r! && row >= t! && row <= b!) ? '#' : '.').join(''));
  const level = parseLevel({
    format: 'pjx-level', version: 1, name: 'Test', legend: { '.': 'empty', '#': 'solid' }, spawn: { x, y }, rows,
  });
  const player = new Player(level);
  const t = { ...TUNING, ...tuning };
  const events: PlayerEvent['type'][] = [];
  /** Runs for a time and returns the highest point of the feet. `until` can end it early. */
  const run = (seconds: number, input: Partial<PlayerInput> = {}, until = () => false) => {
    let top = player.y;
    for (let i = 0; i < Math.round(seconds / STEP) && !until(); i++) {
      events.push(...player.step(STEP, { ...IDLE, ...input }, t).map(({ type }) => type));
      top = Math.min(top, player.y);
    }
    return top;
  };
  const press = (input: Partial<PlayerInput> = {}) => run(STEP, { jumpHeld: true, ...input, jumpPressed: true });
  run(STEP);
  events.length = 0;
  return { player, level, events, run, press };
}

describe('running', () => {
  it('reaches top speed quickly and stops quickly', () => {
    const { player, run } = setUp({ x: 3 });
    run(0.15, RIGHT);
    expect(player.velocityX).toBe(TUNING.runSpeed);
    run(0.1);
    expect(player.velocityX).toBe(0);
  });

  it('stops flush against a wall', () => {
    const { player, run } = setUp({ boxes: [[14, 0, 14, 14]] });
    run(1, RIGHT);
    expect(player.x).toBeCloseTo(14 - BODY.width / 2);
    expect(player.mode).toBe('ground');
  });
});

describe('jumping', () => {
  it.each(Object.entries(BUILT_IN_PRESETS))('reaches the height on the slider with %s', (_, tuning) => {
    const { player, run, press } = setUp({ tuning });
    press();
    expect(15 - run(1, HOLD)).toBeCloseTo(tuning.jumpHeight, 1);
    expect(player.mode).toBe('ground');
  });

  it('is much lower after a tap', () => {
    const { run, press } = setUp();
    press({ jumpHeld: false });
    expect(15 - run(1)).toBeLessThan(TUNING.jumpHeight / 2);
  });

  it('allows one double jump, until landing', () => {
    const { events, run, press } = setUp();
    press();
    run(0.3, HOLD);
    press();
    run(0.3, HOLD);
    press();
    run(1.5, HOLD);
    press();
    expect(events).toEqual(['jump', 'airJump', 'land', 'jump']);
  });

  it('reaches the double jump height from wherever it starts', () => {
    const { player, run, press } = setUp();
    press();
    run(0.36, HOLD);
    const from = player.y;
    press();
    expect(from - run(0.6, HOLD)).toBeCloseTo(TUNING.airJumpHeight, 1);
  });

  it('still counts as a ground jump just after running off a ledge', () => {
    const ledge = { x: 4, y: 10, boxes: [[0, 10, 5, 10]] };
    const late = (seconds: number) => {
      const { player, events, run, press } = setUp(ledge);
      run(1, RIGHT, () => player.mode === 'air');
      run(seconds, RIGHT);
      press(RIGHT);
      return events;
    };
    expect(late(TUNING.coyoteTime - 0.03)).toEqual(['jump']);
    expect(late(TUNING.coyoteTime + 0.03)).toEqual(['airJump']);
  });

  it('remembers a press just before landing', () => {
    const { player, events, run, press } = setUp({ y: 8, tuning: { airJumps: 0 } });
    run(2, {}, () => player.y > 14);
    press();
    run(0.1, HOLD);
    expect(events).toEqual(['land', 'jump']);
  });

  it('saves the double jump when the ground is a moment away', () => {
    const { player, events, run, press } = setUp({ y: 8 });
    run(0.1);
    player.airJumpsLeft = 1;
    run(2, {}, () => player.y > 14.5);
    press();
    run(0.1, HOLD);
    expect(events).toEqual(['land', 'jump']);
  });

  it('slips past the corner of a ceiling, but not past its middle', () => {
    const clip = (x: number) => {
      const { run, press } = setUp({ x, boxes: [[10, 12, 12, 12]] });
      press();
      return 15 - run(0.5, HOLD);
    };
    expect(clip(10 - BODY.width / 2 + 0.2)).toBeCloseTo(TUNING.jumpHeight, 1);
    expect(clip(11)).toBeCloseTo(2 - BODY.height);
  });
});

describe('walls', () => {
  const WALL = { x: 12.5, y: 8, boxes: [[13, 0, 13, 14]] };
  const SHAFT = { x: 9.5, boxes: [[7, 2, 7, 13], [12, 2, 12, 14]] };

  it('slides slowly only while pushing into the wall', () => {
    const { player, run } = setUp(WALL);
    run(0.5, RIGHT);
    expect(player.mode).toBe('slide');
    expect(player.velocityY).toBe(TUNING.slideSpeed);
    run(0.1);
    expect(player.mode).toBe('air');
  });

  it('holds still while clinging, for as long as the trigger is held', () => {
    const { player, run } = setUp(WALL);
    run(0.1, RIGHT);
    run(STEP, CLING);
    const { y } = player;
    run(3, CLING);
    expect(player.mode).toBe('cling');
    expect(player.y).toBe(y);
    run(0.1);
    expect(player.y).toBeGreaterThan(y);
  });

  it('keeps a jump along a wall at full height when the trigger was already held', () => {
    const { player, run, press } = setUp({ ...WALL, y: 15 });
    run(0.2, { ...RIGHT, ...CLING });
    press({ ...RIGHT, ...CLING });
    run(1, { ...RIGHT, ...CLING, ...HOLD });
    expect(player.mode).toBe('cling');
    expect(15 - player.y).toBeCloseTo(TUNING.jumpHeight, 1);
  });

  it('jumps away from the wall even while pushing into it, and gives back the double jump', () => {
    const { player, events, run, press } = setUp(WALL);
    run(0.3, RIGHT);
    player.airJumpsLeft = 0;
    press(RIGHT);
    run(0.1, { ...RIGHT, ...HOLD });
    expect(player.velocityX).toBeLessThan(0);
    press(HOLD);
    expect(events).toEqual(['wallJump', 'airJump']);
  });

  it('still wall jumps just after letting go', () => {
    const { events, run, press } = setUp({ ...WALL, tuning: { wallReach: 0.02 } });
    run(0.3, RIGHT);
    run(0.06, LEFT);
    press(LEFT);
    expect(events).toEqual(['wallJump']);
  });

  it('can climb a shaft with wall jumps alone', () => {
    const { player, run, press } = setUp({ ...SHAFT, tuning: { airJumps: 0 } });
    press();
    run(0.2, { ...RIGHT, ...HOLD });
    for (let i = 0; i < 12 && player.y > 3; i++) {
      const side = i % 2 ? LEFT : RIGHT;
      run(1, { ...side, ...HOLD }, () => player.mode === 'slide');
      press(side);
    }
    expect(player.y).toBeLessThan(3);
  });
});

it('never ends up inside a wall, even with every slider at its fastest', () => {
  const fastest = Object.fromEntries(
    Object.entries(SETTINGS).map(([name, { min, max }]) => [name, name === 'timeToApex' ? min : max]),
  ) as Tuning;
  const { player, level, run } = setUp({ boxes: [[5, 9, 7, 9], [12, 5, 12, 12], [0, 3, 2, 3]], tuning: fastest });
  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 3000; i++) {
    run(STEP * 4, { moveX: Math.round(random() * 2 - 1), jumpPressed: random() < 0.2, jumpHeld: random() < 0.7, clingHeld: random() < 0.2 });
    const body = {
      left: player.x - BODY.width / 2, right: player.x + BODY.width / 2, top: player.y - BODY.height, bottom: player.y,
    };
    expect(level.hitsSolid(body)).toBe(false);
  }
});
