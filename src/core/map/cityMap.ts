import type { CollisionWorld } from '../car/types';
import { TILE_HEIGHT, TILE_WIDTH, worldToTile, type TileCoord, type Vec2 } from '../iso';

export type TileKind = 'grass' | 'road' | 'sidewalk' | 'building' | 'tree' | 'water';

/** One tile of the map. Buildings also say how many floors tall they are. */
export type MapCell =
  { kind: 'building'; floors: number } | { kind: Exclude<TileKind, 'building'> };

/** Maps each character of an ASCII layout to the cell it stands for. */
export type MapLegend = Readonly<Record<string, MapCell>>;

const SOLID_KINDS: ReadonlySet<TileKind> = new Set(['building', 'tree', 'water']);

export function isSolidKind(kind: TileKind): boolean {
  return SOLID_KINDS.has(kind);
}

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

  tileAt(col: number, row: number): TileKind | undefined {
    return this.cellAt(col, row)?.kind;
  }

  /** Number of floors of the building on the tile, or 0 when there is none. */
  floorsAt(col: number, row: number): number {
    const cell = this.cellAt(col, row);
    return cell?.kind === 'building' ? cell.floors : 0;
  }

  isSolidTile(col: number, row: number): boolean {
    const kind = this.tileAt(col, row);
    return kind === undefined || isSolidKind(kind);
  }

  isSolidAt(point: Vec2): boolean {
    const { col, row } = worldToTile(point);
    return this.isSolidTile(col, row);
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

export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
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
