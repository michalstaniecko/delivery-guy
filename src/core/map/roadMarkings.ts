import { TILE_WIDTH, type Vec2 } from '../iso';
import type { CityMap } from './cityMap';

export interface Segment {
  from: Vec2;
  to: Vec2;
}

/** World position of a point given in (fractional) tile coordinates. */
function tilePointToWorld(col: number, row: number): Vec2 {
  const half = TILE_WIDTH / 2;
  return { x: (col - row) * half, y: (col + row) * half };
}

/**
 * Tile edges that run down the middle of a two-tile-wide road, in world space.
 *
 * An edge between two road tiles is a centre line when the tiles just beyond
 * them, across the road, are not road — so intersections stay unmarked.
 */
export function roadCentreLines(map: CityMap): Segment[] {
  const isRoad = (col: number, row: number) => map.tileAt(col, row) === 'road';
  const lines: Segment[] = [];
  for (let row = 0; row < map.rows; row++) {
    for (let col = 0; col < map.cols; col++) {
      if (!isRoad(col, row)) continue;
      const roadAlongRows = isRoad(col + 1, row) && !isRoad(col - 1, row) && !isRoad(col + 2, row);
      if (roadAlongRows) {
        lines.push({
          from: tilePointToWorld(col + 0.5, row - 0.5),
          to: tilePointToWorld(col + 0.5, row + 0.5),
        });
      }
      const roadAlongCols = isRoad(col, row + 1) && !isRoad(col, row - 1) && !isRoad(col, row + 2);
      if (roadAlongCols) {
        lines.push({
          from: tilePointToWorld(col - 0.5, row + 0.5),
          to: tilePointToWorld(col + 0.5, row + 0.5),
        });
      }
    }
  }
  return lines;
}
