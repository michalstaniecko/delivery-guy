import { kmhToSpeed } from '../car/carPhysics';
import type { CollisionWorld } from '../car/types';
import {
  TILE_HEIGHT,
  TILE_SIDE,
  TILE_WIDTH,
  tileCenterToWorld,
  worldToTile,
  worldToTileFloat,
  type TileCoord,
  type Vec2,
} from '../iso';
import { movePolygon, polygonContains, type ConvexPolygon } from '../polygon';
import type { ScreenRect } from '../screenRect';
import type { MapCell, MapLegend } from '../world/elements';

/** Element group whose tiles count as road, e.g. for the centre lines. */
const ROAD_GROUP = 'roads';
const SIDEWALK_GROUP = 'sidewalks';

/**
 * A rectangular grid of tiles indexed by (col, row), see `core/iso` for how
 * tiles sit in world space. Everything outside the grid counts as solid, so
 * the map edge is a wall.
 */
export class CityMap implements CollisionWorld {
  readonly cols: number;
  readonly rows: number;
  private readonly cells: readonly (readonly MapCell[])[];

  constructor(cells: readonly (readonly MapCell[])[]) {
    const cols = cells[0]?.length ?? 0;
    if (cols === 0 || cells.some((row) => row.length !== cols)) {
      throw new Error('CityMap needs a non-empty rectangular grid of cells');
    }
    this.cells = cells;
    this.rows = cells.length;
    this.cols = cols;
  }

  cellAt(col: number, row: number): MapCell | undefined {
    return this.cells[row]?.[col];
  }

  isRoad(col: number, row: number): boolean {
    return this.cellAt(col, row)?.ground.group === ROAD_GROUP;
  }

  isSidewalk(col: number, row: number): boolean {
    return this.cellAt(col, row)?.ground.group === SIDEWALK_GROUP;
  }

  isSolidTile(col: number, row: number): boolean {
    const cell = this.cellAt(col, row);
    if (cell === undefined || cell.ground.solid) return true;
    return cell.object?.solid === true && cell.object.footprint === undefined;
  }

  /** Whether nothing on the tile can stop a car, not even an object that fills only part of it. */
  isClearTile(col: number, row: number): boolean {
    return !this.isSolidTile(col, row) && !this.cellAt(col, row)?.object?.solid;
  }

  isSolidAt(point: Vec2): boolean {
    const { col, row } = worldToTile(point);
    if (this.isSolidTile(col, row)) return true;
    const footprint = this.footprintOn(col, row);
    return footprint !== undefined && polygonContains(footprint, point);
  }

  obstaclesNear(point: Vec2, distance: number): ConvexPolygon[] {
    const { col, row } = worldToTileFloat(point);
    const reach = distance / TILE_SIDE;
    const footprints: ConvexPolygon[] = [];
    for (let c = Math.round(col - reach); c <= Math.round(col + reach); c++) {
      for (let r = Math.round(row - reach); r <= Math.round(row + reach); r++) {
        const footprint = this.footprintOn(c, r);
        if (footprint) footprints.push(footprint);
      }
    }
    return footprints;
  }

  private footprintOn(col: number, row: number): ConvexPolygon | undefined {
    const footprint = this.cellAt(col, row)?.object?.footprint;
    return footprint && movePolygon(footprint, tileCenterToWorld({ col, row }));
  }

  speedLimitAt(point: Vec2): number | undefined {
    const { col, row } = worldToTile(point);
    const limit = this.cellAt(col, row)?.ground.speedLimitKmh;
    return limit === undefined ? undefined : kmhToSpeed(limit);
  }

  /** Every tile in drawing order: back (top of the screen) to front. */
  *tilesBackToFront(): Generator<TileCoord & { cell: MapCell }> {
    for (let diagonal = 0; diagonal < this.cols + this.rows - 1; diagonal++) {
      for (let row = 0; row < this.rows; row++) {
        const col = diagonal - row;
        const cell = this.cellAt(col, row);
        if (cell) yield { col, row, cell };
      }
    }
  }
}

/** Builds a map from rows of characters; row i becomes map row i, character j becomes col j. */
export function parseCityMap(rows: readonly string[], legend: MapLegend): CityMap {
  const cells = rows.map((line, row) =>
    [...line].map((symbol, col) => {
      const cell = legend[symbol];
      if (!cell) throw new Error(`Unknown map symbol '${symbol}' at col ${col}, row ${row}`);
      return cell;
    }),
  );
  return new CityMap(cells);
}

/** Screen-space rectangle that encloses every tile's ground diamond. */
export function mapScreenBounds(map: Pick<CityMap, 'cols' | 'rows'>): ScreenRect {
  const halfWidth = TILE_WIDTH / 2;
  const halfHeight = TILE_HEIGHT / 2;
  const left = -map.rows * halfWidth;
  const right = map.cols * halfWidth;
  const top = -halfHeight;
  const bottom = (map.cols + map.rows - 1) * halfHeight;
  return { x: left, y: top, width: right - left, height: bottom - top };
}
