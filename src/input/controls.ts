import type { PlayerInput } from '../player/player';
import { isReadable, Pad, PadState, readPad } from './gamepad';
import { Keyboard } from './keyboard';

export type Command = 'reset' | 'panel' | 'previousPreset' | 'nextPreset';
const COMMANDS: Command[] = ['reset', 'panel', 'previousPreset', 'nextPreset'];

/** Merges keyboard and controllers, so either works at any moment. */
export class Controls {
  readonly keyboard = new Keyboard();
  private padBefore: PadState | null = null;
  private jumpPressed = false;
  private held = { moveX: 0, jumpHeld: false, clingHeld: false };

  /** Call once per frame. Returns the commands whose buttons just went down. */
  update(pads: readonly (Pad | null)[]): Command[] {
    const { keyboard, padBefore } = this;
    const states = pads.filter((pad) => pad !== null).filter(isReadable).map(readPad);
    // With several controllers connected, the one in use wins.
    const pad = states.find((state) => Object.values(state).some(Boolean)) ?? states[0] ?? null;
    this.padBefore = pad;
    const keys = keyboard.takePresses();
    const padPressed = (button: 'jump' | Command) => Boolean(pad?.[button] && !padBefore?.[button]);

    if (keys.has('jump') || padPressed('jump')) this.jumpPressed = true;
    this.held = {
      moveX: keyboard.moveX || (pad?.moveX ?? 0),
      jumpHeld: keyboard.isHeld('jump') || (pad?.jump ?? false),
      clingHeld: keyboard.isHeld('cling') || (pad?.cling ?? false),
    };
    return COMMANDS.filter((command) => padPressed(command) || keys.has(command as 'reset' | 'panel'));
  }

  /** The input for one step. A jump press counts once, and waits if a fast display draws a frame without a step. */
  takeStep(): PlayerInput {
    const { jumpPressed } = this;
    this.jumpPressed = false;
    return { ...this.held, jumpPressed };
  }
}
