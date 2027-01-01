/** The parts of the browser's `Gamepad` that this reads. */
export interface Pad {
  mapping: string;
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value: number }[];
}

// Positions in the browser's "standard" layout, the same for Xbox and PlayStation controllers.
const A = 0;
const X = 2;
const LEFT_BUMPER = 4;
const RIGHT_BUMPER = 5;
const LEFT_TRIGGER = 6;
const RIGHT_TRIGGER = 7;
const VIEW = 8;
const MENU = 9;
const DPAD_LEFT = 14;
const DPAD_RIGHT = 15;

/** Worn sticks rest slightly off center. */
const DEAD_ZONE = 0.2;
/** The stick counts as fully tilted from here, since sticks rarely reach their rim. */
const FULL_TILT = 0.8;
const TRIGGER_DOWN = 0.3;

export interface PadState {
  moveX: number;
  jump: boolean;
  cling: boolean;
  reset: boolean;
  panel: boolean;
  previousPreset: boolean;
  nextPreset: boolean;
}

/** Only controllers with the standard layout are read. Others would mix up the buttons. */
export const isReadable = (pad: Pad) => pad.mapping === 'standard';

function shapeStick(tilt: number): number {
  const strength = (Math.abs(tilt) - DEAD_ZONE) / (FULL_TILT - DEAD_ZONE);
  return strength <= 0 ? 0 : Math.sign(tilt) * Math.min(1, strength);
}

export function readPad(pad: Pad): PadState {
  const isDown = (button: number) => pad.buttons[button]?.pressed ?? false;
  const isPulled = (trigger: number) => (pad.buttons[trigger]?.value ?? 0) > TRIGGER_DOWN;
  const dpad = Number(isDown(DPAD_RIGHT)) - Number(isDown(DPAD_LEFT));
  return {
    moveX: dpad || shapeStick(pad.axes[0] ?? 0),
    jump: isDown(A) || isDown(X),
    cling: isPulled(LEFT_TRIGGER) || isPulled(RIGHT_TRIGGER),
    reset: isDown(VIEW),
    panel: isDown(MENU),
    previousPreset: isDown(LEFT_BUMPER),
    nextPreset: isDown(RIGHT_BUMPER),
  };
}
