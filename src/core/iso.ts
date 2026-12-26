/**
 * Isometric (2:1 dimetric) projection.
 *
 * World space is the ground plane seen from above, in pixels: +x points to the
 * screen's right, +y points toward the viewer (down the screen). Projecting to
 * the screen keeps x and halves y, which is what a camera elevated 30° sees.
 *
 * The tile grid is rotated 45° in world space, so each tile is a diamond
 * TILE_WIDTH wide and TILE_HEIGHT tall on screen.
 */

export const TILE_WIDTH = 128;
export const TILE_HEIGHT = TILE_WIDTH / 2;
const HALF_TILE_WIDTH = TILE_WIDTH / 2;
/** Length of a tile's edge in world space, where the edges run diagonally. */
export const TILE_SIDE = TILE_WIDTH * Math.SQRT1_2;

export interface Vec2 {
  x: number;
  y: number;
}

export interface TileCoord {
  col: number;
  row: number;
}

export function worldToScreen(world: Vec2): Vec2 {
  return { x: world.x, y: world.y / 2 };
}

export function screenToWorld(screen: Vec2): Vec2 {
  return { x: screen.x, y: screen.y * 2 };
}

/** World position of the centre of a tile. */
export function tileCenterToWorld({ col, row }: TileCoord): Vec2 {
  return { x: (col - row) * HALF_TILE_WIDTH, y: (col + row) * HALF_TILE_WIDTH };
}

/** Fractional tile coordinates of a world position; tile centres are integers. */
export function worldToTileFloat(world: Vec2): TileCoord {
  return {
    col: (world.x + world.y) / TILE_WIDTH,
    row: (world.y - world.x) / TILE_WIDTH,
  };
}

export function worldToTile(world: Vec2): TileCoord {
  const { col, row } = worldToTileFloat(world);
  return { col: Math.round(col), row: Math.round(row) };
}

/**
 * Index of the sprite frame that shows a vehicle facing `heading`.
 *
 * Heading is the travel direction in world space, in radians, measured from +x
 * toward −y (counter-clockwise as seen on screen). Frame 0 faces screen right and
 * each next frame turns a further 360°/frameCount counter-clockwise, matching the
 * Blender render in `tools/blender/scena.py`.
 */
export function headingToFrame(heading: number, frameCount: number): number {
  const step = (Math.PI * 2) / frameCount;
  const frame = Math.round(heading / step) % frameCount;
  return frame < 0 ? frame + frameCount : frame;
}

/** Unit vector in world space for a heading (see `headingToFrame`). */
export function headingToVector(heading: number): Vec2 {
  return { x: Math.cos(heading), y: -Math.sin(heading) };
}

/** Headings along the tile grid, whose axes run diagonally in world space. */
const GRID_HEADINGS = {
  '+col': -Math.PI / 4,
  '-col': (3 * Math.PI) / 4,
  '+row': (-3 * Math.PI) / 4,
  '-row': Math.PI / 4,
} as const;
export type GridDirection = keyof typeof GRID_HEADINGS;
export const GRID_DIRECTIONS = Object.keys(GRID_HEADINGS) as readonly GridDirection[];

export function gridHeading(direction: GridDirection): number {
  const heading: number | undefined = GRID_HEADINGS[direction];
  if (heading === undefined) throw new Error(`Unknown direction '${direction}'`);
  return heading;
}
