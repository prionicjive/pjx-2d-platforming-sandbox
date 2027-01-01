import { Application, Container, Graphics } from 'pixi.js';
import type { Level } from '../level/level';
import { BODY, Player, PlayerEvent } from '../player/player';
import { Camera } from './camera';

const COLORS = {
  background: 0x141626, grid: 0x1e2238, ground: 0x39406b, edge: 0x8f9be8, player: 0xffb454, spent: 0xd9703f, eye: 0x1b1d2e,
};
/** Overlap between tiles, which hides the hairline seams that smooth edges would leave. */
const OVERLAP = 0.03;
const EDGE = 0.1;
/** Drawing units per tile for curved shapes. */
const DETAIL = 100;
/** How quickly the body springs back into shape. */
const SPRING_BACK = 14;

/** Draws the room and the player. */
export class View {
  private readonly world = new Container();
  private readonly body = new Container();
  private readonly skin = new Graphics();
  private readonly camera = new Camera();
  /** Above 0 is tall and thin, below 0 is short and wide. */
  private stretch = 0;

  private constructor(private readonly app: Application, private readonly level: Level) {
    // Curves drawn this small come out as a few straight lines, so they are drawn large and scaled down.
    const size = (tiles: number) => tiles * DETAIL;
    this.skin
      .roundRect(size(-BODY.width / 2), size(-BODY.height), size(BODY.width), size(BODY.height), size(0.2)).fill(0xffffff);
    const eyes = new Graphics();
    for (const x of [0.02, 0.2]) eyes.roundRect(size(x), size(-1), size(0.1), size(0.26), size(0.05));
    eyes.fill(COLORS.eye);
    this.skin.scale.set(1 / DETAIL);
    eyes.scale.set(1 / DETAIL);
    this.body.addChild(this.skin, eyes);
    this.world.addChild(drawRoom(level), this.body);
    app.stage.addChild(this.world);
  }

  static async create(host: HTMLElement, level: Level): Promise<View> {
    const app = new Application();
    await app.init({
      preference: 'webgl', // step 3's particle simulation is written for WebGL2
      resizeTo: host,
      resolution: window.devicePixelRatio,
      autoDensity: true,
      antialias: true,
      autoStart: false,
      background: COLORS.background,
    });
    host.append(app.canvas);
    // Opening the panel resizes the game without resizing the window. Drawing right away avoids a blank frame.
    new ResizeObserver(() => {
      app.resize();
      app.render();
    }).observe(host);
    return new View(app, level);
  }

  /** Call when the player is put back at the start. */
  cut() {
    this.camera.cut();
    this.stretch = 0;
  }

  react(event: PlayerEvent) {
    this.stretch = event.type === 'land' ? -Math.min(0.35, event.speed * 0.016) : 0.28;
  }

  draw(player: Player, at: { x: number; y: number }, seconds: number) {
    const { app, body, world } = this;
    // Moving the window to another display can change its sharpness.
    if (app.renderer.resolution !== window.devicePixelRatio) {
      app.renderer.resolution = window.devicePixelRatio;
      app.resize();
    }
    const view = this.camera.follow({ x: at.x, y: at.y - BODY.height / 2 }, seconds, app.screen, this.level);
    world.scale.set(view.scale);
    world.position.set(view.x, view.y);

    this.stretch *= Math.exp(-SPRING_BACK * seconds);
    const tall = 1 + this.stretch;
    // On a wall the eyes look away from it, where the next jump goes.
    const onWall = player.mode === 'slide' || player.mode === 'cling';
    body.scale.set((onWall ? -player.facing : player.facing) / tall, tall);
    body.position.set(at.x, at.y);
    this.skin.tint = player.mode === 'air' && player.airJumpsLeft === 0 ? COLORS.spent : COLORS.player;
    app.render();
  }
}

/** Plain shapes until there is art. The faint grid marks single tiles, which makes jumps easy to measure by eye. */
function drawRoom(level: Level): Container {
  const grid = new Graphics();
  for (let x = 0; x <= level.width; x++) grid.rect(x - 0.02, 0, 0.04, level.height);
  for (let y = 0; y <= level.height; y++) grid.rect(0, y - 0.02, level.width, 0.04);
  grid.fill(COLORS.grid);

  const ground = new Graphics();
  const edges = new Graphics();
  for (let row = 0; row < level.height; row++) {
    for (let column = 0; column < level.width; column++) {
      if (!level.isSolid(column, row)) continue;
      const open = {
        left: !level.isSolid(column - 1, row), right: !level.isSolid(column + 1, row),
        above: !level.isSolid(column, row - 1), below: !level.isSolid(column, row + 1),
      };
      ground.rect(column, row, open.right ? 1 : 1 + OVERLAP, open.below ? 1 : 1 + OVERLAP);
      const wide = open.right ? 1 : 1 + OVERLAP;
      const high = open.below ? 1 : 1 + OVERLAP;
      if (open.above) edges.rect(column, row, wide, EDGE);
      if (open.below) edges.rect(column, row + 1 - EDGE, wide, EDGE);
      if (open.left) edges.rect(column, row, EDGE, high);
      if (open.right) edges.rect(column + 1 - EDGE, row, EDGE, high);
    }
  }
  const room = new Container();
  room.addChild(grid, ground.fill(COLORS.ground), edges.fill(COLORS.edge));
  return room;
}
