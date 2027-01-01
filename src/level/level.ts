import { isSolidTile, isTileName, TileName } from './tiles';

const FORMAT = 'pjx-level';
const VERSION = 1;

/** A box in tiles. `y` counts down. */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Keeps a box that only touches a tile from counting as inside it. */
const SKIN = 1e-6;

/** A room made of tiles. One tile is one world unit, and `y` counts down. */
export class Level {
  constructor(
    readonly name: string,
    readonly width: number,
    readonly height: number,
    /** Where the player's feet start. */
    readonly spawn: { readonly x: number; readonly y: number },
    /** Row by row from the top left. */
    private readonly tiles: readonly TileName[],
  ) {}

  /** Everything outside the room is solid, so nothing can leave it. */
  isSolid(column: number, row: number): boolean {
    if (column < 0 || row < 0 || column >= this.width || row >= this.height) return true;
    return isSolidTile(this.tiles[row * this.width + column]!);
  }

  hitsSolid({ left, right, top, bottom }: Box): boolean {
    for (let row = Math.floor(top + SKIN); row < bottom - SKIN; row++) {
      for (let column = Math.floor(left + SKIN); column < right - SKIN; column++) {
        if (this.isSolid(column, row)) return true;
      }
    }
    return false;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Reads the contents of a level file. Throws an error that says what is wrong with it. */
export function parseLevel(data: unknown): Level {
  const fail = (reason: string): never => {
    throw new Error(`Can't load this level: ${reason}`);
  };
  if (!isRecord(data) || data.format !== FORMAT) return fail('it is not a level file.');
  if (data.version !== VERSION) return fail(`it has version ${String(data.version)}, and this build reads version ${VERSION}.`);
  const { name, legend, rows, spawn } = data;
  if (typeof name !== 'string' || !name) return fail('it has no name.');
  if (!isRecord(legend)) return fail('it has no legend.');
  if (!Array.isArray(rows) || rows.length === 0) return fail('it has no rows.');

  const width = typeof rows[0] === 'string' ? rows[0].length : 0;
  if (width === 0) return fail('row 1 is empty.');
  const tiles = rows.flatMap((row: unknown, index) => {
    if (typeof row !== 'string' || row.length !== width) return fail(`row ${index + 1} is not ${width} tiles wide.`);
    return row.split('').map((symbol): TileName => {
      const tile = Object.hasOwn(legend, symbol) ? legend[symbol] : undefined;
      return isTileName(tile) ? tile : fail(`"${symbol}" in row ${index + 1} is not a known tile.`);
    });
  });

  if (!isRecord(spawn) || typeof spawn.x !== 'number' || typeof spawn.y !== 'number') return fail('it has no spawn point.');
  const { x, y } = spawn;
  if (!(x >= 0 && x <= width && y >= 0 && y <= rows.length)) return fail('the spawn point is outside the room.');
  return new Level(name, width, rows.length, { x, y }, tiles);
}
