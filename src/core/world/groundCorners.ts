import { TILE_HEIGHT, TILE_WIDTH, tileCenterToWorld, worldToScreen } from '../iso';
import type { CityMap } from '../map/cityMap';
import type { ScreenRect } from '../screenRect';
import { pickVariant, type GroundSheet } from './elements';

/** Frame of the ground sheet for one corner between four tiles, with where it covers the screen. */
export interface GroundCorner {
  frame: number;
  area: ScreenRect;
}

/** Surfaces around a corner, clockwise from the tile furthest up the screen. */
export type CornerSurfaces = readonly [top: string, right: string, bottom: string, left: string];

/**
 * Drawing by corner instead of by tile lets one image show how neighbouring surfaces meet, such as
 * a rounded curb. The corners along the edge reach half a tile beyond the map, where the map's
 * outermost tiles go on.
 */
export function groundCorners(map: CityMap, sheet: GroundSheet): GroundCorner[] {
  const surfaceAt = (col: number, row: number) =>
    map.cellAt(clamp(col, map.cols), clamp(row, map.rows))!.ground.id;
  const width = sheet.frameWidth / sheet.pixelRatio;
  const height = sheet.frameHeight / sheet.pixelRatio;
  const corners: GroundCorner[] = [];
  for (let row = -1; row < map.rows; row++) {
    for (let col = -1; col < map.cols; col++) {
      const surfaces: CornerSurfaces = [
        surfaceAt(col, row),
        surfaceAt(col + 1, row),
        surfaceAt(col + 1, row + 1),
        surfaceAt(col, row + 1),
      ];
      const { x, y } = worldToScreen(tileCenterToWorld({ col: col + 0.5, row: row + 0.5 }));
      corners.push({
        frame: cornerFrame(sheet, surfaces, col, row),
        area: { x: x - width / 2, y: y - height / 2, width, height },
      });
    }
  }
  return corners;
}

/** How far the drawn ground reaches beyond the map. */
export const GROUND_MARGIN = { width: TILE_WIDTH / 2, height: TILE_HEIGHT / 2 } as const;

/** The frames are numbered as if the surfaces were the digits of a number, the top one first. */
export function cornerFrame(
  { surfaces, plainFrames }: GroundSheet,
  corner: CornerSurfaces,
  col: number,
  row: number,
): number {
  const [top] = corner;
  if (corner.every((surface) => surface === top)) return pickVariant(plainFrames[top]!, col, row);
  return corner.reduce(
    (number, surface) => number * surfaces.length + surfaces.indexOf(surface),
    0,
  );
}

function clamp(index: number, count: number): number {
  return Math.min(Math.max(index, 0), count - 1);
}
