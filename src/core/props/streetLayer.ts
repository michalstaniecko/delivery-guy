import {
  gridHeading,
  tileCenterToWorld,
  type GridDirection,
  type TileCoord,
  type Vec2,
} from '../iso';
import type { CityMap } from '../map/cityMap';
import { DEFAULT_FACING, EMPTY_SYMBOL, type PropCatalogue, type PropKind } from './propCatalogue';

/** Where a prop stands when the game starts. */
export interface PropPlacement {
  kind: PropKind;
  position: Vec2;
  facing: number;
}

/** Tiles from the middle of a sidewalk to the props along its curb, clear of passing trucks. */
const CURB_OFFSET = 0.28;

const TOWARD: readonly { direction: GridDirection; col: number; row: number }[] = [
  { direction: '+row', col: 0, row: 1 },
  { direction: '+col', col: 1, row: 0 },
  { direction: '-row', col: 0, row: -1 },
  { direction: '-col', col: -1, row: 0 },
];

/**
 * Reads the `street` layer of a map, drawn like its `layout`: one character for each tile, a
 * space for none. A single prop next to a road stands at the curb and faces the road.
 */
export function parseStreetLayer(
  rows: readonly string[],
  map: CityMap,
  { symbols }: PropCatalogue,
): PropPlacement[] {
  const lines = rows.map((line) => [...line]);
  if (lines.length !== map.rows || lines.some((line) => line.length !== map.cols)) {
    throw new Error('The `street` layer must have the same size as the `layout`');
  }
  return lines.flatMap((line, row) =>
    line.flatMap((character, col): PropPlacement[] => {
      if (character === EMPTY_SYMBOL) return [];
      const place = `at col ${col}, row ${row}`;
      const symbol = symbols.get(character);
      if (!symbol) throw new Error(`Unknown street symbol '${character}' ${place}`);
      if (map.isRoad(col, row) || !map.isClearTile(col, row)) {
        throw new Error(`Street props ${place} need a tile that is neither road nor solid`);
      }
      if (symbol.type === 'single') return [placeAtCurb(symbol.kind, { col, row }, map)];
      return symbol.members.map(({ kind, offset, facing }) => ({
        kind,
        facing,
        position: tileCenterToWorld({ col: col + offset.x, row: row + offset.y }),
      }));
    }),
  );
}

function placeAtCurb(kind: PropKind, { col, row }: TileCoord, map: CityMap): PropPlacement {
  const roads = TOWARD.filter((side) => map.isRoad(col + side.col, row + side.row));
  const shiftAlong = (axis: 'col' | 'row') =>
    roads.reduce((sum, side) => sum + side[axis], 0) * CURB_OFFSET;
  return {
    kind,
    facing: gridHeading(roads[0]?.direction ?? DEFAULT_FACING),
    position: tileCenterToWorld({ col: col + shiftAlong('col'), row: row + shiftAlong('row') }),
  };
}
