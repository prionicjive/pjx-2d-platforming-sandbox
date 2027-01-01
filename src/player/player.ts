import type { Box, Level } from '../level/level';
import type { Tuning } from './tuning';

/** What the player asks for during one step. */
export interface PlayerInput {
  /** From -1 (left) to 1 (right). */
  moveX: number;
  /** True only for the first step after the press. */
  jumpPressed: boolean;
  jumpHeld: boolean;
  clingHeld: boolean;
}

export type PlayerMode = 'ground' | 'air' | 'slide' | 'cling';

/** Moments that the picture, and later sound and particles, react to. */
export type PlayerEvent = { type: 'jump' | 'airJump' | 'wallJump' } | { type: 'land'; speed: number };

type Side = -1 | 0 | 1;

/** Size of the body in tiles. */
export const BODY = { width: 0.7, height: 1.3 };

/** How far the stick has to lean to count as pushing into a wall. */
const PUSH = 0.3;
/** How close a wall has to be to hold on to it. */
const TOUCH = 0.06;
/** A jump pressed this close to landing, in seconds, waits for the ground instead of spending the double jump. */
const ALMOST_LANDED = 0.06;

const approach = (value: number, target: number, change: number) =>
  value < target ? Math.min(target, value + change) : Math.max(target, value - change);

const bodyAt = (x: number, y: number): Box => ({
  left: x - BODY.width / 2, right: x + BODY.width / 2, top: y - BODY.height, bottom: y,
});

/** Gravity on the way up, so that a full jump takes `timeToApex`. */
const gravityOf = (t: Tuning) => (2 * t.jumpHeight) / t.timeToApex ** 2;

/** Launch speed that reaches exactly `height` while jump is held, counting the lighter gravity near the top. */
function launchSpeed(height: number, t: Tuning): number {
  const gravity = gravityOf(t);
  const hangHeight = t.hangSpeed ** 2 / (2 * gravity * t.hangGravity);
  if (height <= hangHeight) return Math.sqrt(2 * gravity * t.hangGravity * height);
  return Math.sqrt(t.hangSpeed ** 2 + 2 * gravity * (height - hangHeight));
}

/** The movement rules. Knows nothing of the screen or of input devices. */
export class Player {
  /** Middle of the feet, in tiles. */
  x: number;
  y: number;
  /** Tiles per second. Up is negative. */
  velocityX = 0;
  velocityY = 0;
  mode: PlayerMode = 'air';
  facing: -1 | 1 = 1;
  airJumpsLeft = 0;

  /** Time left to still jump after leaving the ground. */
  private coyote = 0;
  /** Time left for an early jump press to count. */
  private buffer = 0;
  /** Time left to still jump after leaving a wall, and the side it was on. */
  private wallGrace = 0;
  private wallSide: Side = 0;
  /** Time left in which a wall jump carries the player away, whatever the stick does. */
  private wallLock = 0;
  private wallLockDirection: Side = 0;
  /** True from a jump until the top, or until the button is let go. */
  private jumpRising = false;
  private clingWasHeld = false;

  constructor(private readonly level: Level) {
    this.x = level.spawn.x;
    this.y = level.spawn.y;
  }

  step(dt: number, input: PlayerInput, t: Tuning): PlayerEvent[] {
    const events: PlayerEvent[] = [];
    this.updateTimers(dt, input, t);
    const jump = this.tryJump(input, t);
    if (jump) events.push({ type: jump });

    const clingPressed = input.clingHeld && !this.clingWasHeld;
    this.clingWasHeld = input.clingHeld;
    if (!jump && this.canCling(input, clingPressed)) {
      this.holdWall();
      return events;
    }

    this.steer(dt, input, t);
    const before = this.velocityY;
    const sliding = !jump && this.canSlide(input);
    this.fall(dt, input, t, sliding);

    this.moveX(this.velocityX * dt);
    const wasOnGround = this.mode === 'ground';
    // The average of both speeds makes the height exact, whatever the step length.
    const landed = this.moveY(((before + this.velocityY) / 2) * dt, t);
    if (landed) {
      if (!wasOnGround) events.push({ type: 'land', speed: before });
      this.mode = 'ground';
      this.airJumpsLeft = t.airJumps;
      this.wallGrace = 0;
      this.wallLock = 0;
    } else if (sliding && this.touchingSide(TOUCH) !== 0) {
      this.mode = 'slide';
      this.wallSide = Math.sign(input.moveX) as Side;
      this.wallGrace = t.wallGrace;
      this.airJumpsLeft = t.airJumps;
    } else {
      this.mode = 'air';
    }
    return events;
  }

  private updateTimers(dt: number, input: PlayerInput, t: Tuning) {
    this.coyote = this.mode === 'ground' ? t.coyoteTime : this.coyote - dt;
    this.buffer = input.jumpPressed ? t.jumpBuffer : this.buffer - dt;
    this.wallGrace = this.mode === 'cling' ? t.wallGrace : this.wallGrace - dt;
    this.wallLock -= dt;
    if (this.mode === 'cling') this.airJumpsLeft = t.airJumps;
  }

  /** Picks the jump that fits: off the ground, off a wall, or in the air. */
  private tryJump(input: PlayerInput, t: Tuning): 'jump' | 'airJump' | 'wallJump' | null {
    if (!input.jumpPressed && this.buffer <= 0) return null;
    if (this.mode === 'ground' || this.coyote > 0) {
      this.launch(t.jumpHeight, t);
      return 'jump';
    }
    const side = this.touchingSide(t.wallReach, input.moveX) || (this.wallGrace > 0 ? this.wallSide : 0);
    if (side !== 0) {
      this.launch(t.wallJumpHeight, t);
      this.wallLockDirection = side === 1 ? -1 : 1;
      this.velocityX = this.wallLockDirection * t.wallJumpPush;
      this.facing = this.wallLockDirection;
      this.wallLock = t.wallJumpLock;
      this.airJumpsLeft = t.airJumps;
      return 'wallJump';
    }
    if (this.airJumpsLeft <= 0 || (this.buffer > 0 && this.isAlmostLanded())) return null;
    this.airJumpsLeft--;
    this.launch(t.airJumpHeight, t);
    return 'airJump';
  }

  private launch(height: number, t: Tuning) {
    this.velocityY = -launchSpeed(height, t);
    this.jumpRising = true;
    this.mode = 'air';
    this.coyote = 0;
    this.buffer = 0;
    this.wallGrace = 0;
    this.wallLock = 0;
  }

  private isAlmostLanded(): boolean {
    if (this.velocityY <= 0) return false;
    const body = bodyAt(this.x, this.y);
    return this.level.hitsSolid({ ...body, bottom: body.bottom + this.velocityY * ALMOST_LANDED });
  }

  /** Which side has a wall within `reach`. With walls on both sides, the one being pushed or faced wins. */
  private touchingSide(reach: number, lean = 0): Side {
    const body = bodyAt(this.x, this.y);
    const left = this.level.hitsSolid({ ...body, left: body.left - reach });
    const right = this.level.hitsSolid({ ...body, right: body.right + reach });
    if (left && right) return Math.abs(lean) > PUSH ? (Math.sign(lean) as Side) : this.facing;
    return left ? -1 : right ? 1 : 0;
  }

  private canCling(input: PlayerInput, pressed: boolean): boolean {
    if (!input.clingHeld || this.mode === 'ground' || this.wallLock > 0) return false;
    // A trigger that was already down doesn't cut a jump along the wall short. It catches once the jump tops out.
    if (this.mode !== 'cling' && !pressed && this.velocityY < 0) return false;
    return this.touchingSide(TOUCH, input.moveX) !== 0;
  }

  private holdWall() {
    const side = this.mode === 'cling' ? this.wallSide : this.touchingSide(TOUCH);
    this.moveX(side * TOUCH);
    this.velocityX = 0;
    this.velocityY = 0;
    this.jumpRising = false;
    this.mode = 'cling';
    this.wallSide = side;
    if (side !== 0) this.facing = side;
  }

  private canSlide(input: PlayerInput): boolean {
    return this.mode !== 'ground' && this.velocityY >= 0 && this.wallLock <= 0
      && Math.abs(input.moveX) > PUSH && this.touchingSide(TOUCH, input.moveX) === Math.sign(input.moveX);
  }

  private steer(dt: number, input: PlayerInput, t: Tuning) {
    const lean = this.wallLock > 0 ? this.wallLockDirection : input.moveX;
    if (lean !== 0) this.facing = lean < 0 ? -1 : 1;
    const target = lean * t.runSpeed;
    const grounded = this.mode === 'ground';
    const turning = target * this.velocityX < 0;
    const slowing = Math.abs(target) < Math.abs(this.velocityX);
    let rate: number;
    if (turning) rate = grounded ? t.groundTurn : t.airAccel;
    else if (slowing) rate = grounded ? t.groundStop : t.airStop;
    else rate = grounded ? t.groundAccel : t.airAccel;
    this.velocityX = approach(this.velocityX, target, rate * dt);
  }

  private fall(dt: number, input: PlayerInput, t: Tuning, sliding: boolean) {
    if (this.velocityY >= 0) this.jumpRising = false;
    const cut = this.jumpRising && !input.jumpHeld;
    const hanging = input.jumpHeld && this.mode === 'air' && Math.abs(this.velocityY) < t.hangSpeed;
    let scale = 1;
    if (cut) scale = t.jumpCut;
    else if (hanging) scale = t.hangGravity;
    else if (this.velocityY >= 0) scale = t.fallGravity;
    const faster = this.velocityY + gravityOf(t) * scale * dt;
    if (sliding) {
      this.velocityY = this.velocityY > t.slideSpeed
        ? approach(this.velocityY, t.slideSpeed, t.slideGrip * dt)
        : Math.min(faster, t.slideSpeed);
    } else {
      this.velocityY = Math.min(faster, t.maxFallSpeed);
    }
  }

  private moveX(distance: number) {
    const x = this.x + distance;
    const body = bodyAt(x, this.y);
    if (!this.level.hitsSolid(body)) {
      this.x = x;
      return;
    }
    // Steps are far shorter than a tile, so the wall is the tile edge that the front just crossed.
    this.x = distance > 0 ? Math.floor(body.right) - BODY.width / 2 : Math.ceil(body.left) + BODY.width / 2;
    this.velocityX = 0;
  }

  /** Returns true if the feet came down on something. */
  private moveY(distance: number, t: Tuning): boolean {
    const y = this.y + distance;
    if (!this.level.hitsSolid(bodyAt(this.x, y))) {
      this.y = y;
      return false;
    }
    if (distance < 0 && this.slipPastCorner(y, t.cornerNudge)) return false;
    this.y = distance > 0 ? Math.floor(y) : Math.ceil(y - BODY.height) + BODY.height;
    this.velocityY = 0;
    return distance > 0;
  }

  /** A head that only clips the corner of a ceiling moves aside instead of stopping the jump. */
  private slipPastCorner(y: number, nudge: number): boolean {
    const { left, right } = bodyAt(this.x, y);
    for (const shift of [Math.ceil(left) - left, Math.floor(right) - right]) {
      if (Math.abs(shift) > nudge || this.level.hitsSolid(bodyAt(this.x + shift, y))) continue;
      this.x += shift;
      this.y = y;
      return true;
    }
    return false;
  }
}
