/** What each tile type does. Level files refer to these by name, so renaming one breaks saved levels. */
const TILE_TYPES = {
  empty: { solid: false },
  solid: { solid: true },
} as const satisfies Record<string, { solid: boolean }>;

export type TileName = keyof typeof TILE_TYPES;

export const isTileName = (name: unknown): name is TileName => typeof name === 'string' && Object.hasOwn(TILE_TYPES, name);

export const isSolidTile = (name: TileName): boolean => TILE_TYPES[name].solid;
