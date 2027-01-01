/** How many tiles fit on the screen from top to bottom. The width follows the window. */
const VIEW_HEIGHT = 18;
/** How quickly the camera catches up. Higher is tighter. */
const FOLLOW = 9;

interface Point {
  x: number;
  y: number;
}

/** Centers on a point without showing anything past the room's edge. A room smaller than the view sits in the middle. */
export function clampView(center: number, view: number, room: number): number {
  if (room <= view) return room / 2;
  return Math.min(room - view / 2, Math.max(view / 2, center));
}

/** Decides which part of the room is on screen. */
export class Camera {
  private center: Point | null = null;

  /** Returns the scale in screen pixels per tile, and where the room's top left corner lands on screen. */
  follow(target: Point, seconds: number, screen: { width: number; height: number }, room: { width: number; height: number }) {
    const scale = screen.height / VIEW_HEIGHT;
    const x = clampView(target.x, screen.width / scale, room.width);
    const y = clampView(target.y, VIEW_HEIGHT, room.height);
    const from = this.center ?? { x, y };
    const share = 1 - Math.exp(-FOLLOW * seconds);
    this.center = { x: from.x + (x - from.x) * share, y: from.y + (y - from.y) * share };
    return {
      scale,
      x: screen.width / 2 - this.center.x * scale,
      y: screen.height / 2 - this.center.y * scale,
    };
  }

  /** Jumps straight to the target on the next frame. */
  cut() {
    this.center = null;
  }
}
