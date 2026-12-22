import { worldToTileFloat, type Vec2 } from '../iso';
import type { CityMap } from '../map/cityMap';

/** A rectangle of tiles where the car stops to load or hand over parcels. */
export interface Place {
  id: string;
  name: string;
  /** Tile with the lowest col and row. */
  col: number;
  row: number;
  cols: number;
  rows: number;
}

export interface Places {
  depot: Place;
  deliveries: readonly Place[];
}

/** Shape of `places` in `public/assets/world/maps/*.json`. */
export type PlacesFile = Places;

export function parsePlaces({ depot, deliveries }: PlacesFile, map: CityMap): Places {
  if (deliveries.length === 0) throw new Error('A map with places needs at least one delivery');
  const ids = new Set<string>();
  for (const place of [depot, ...deliveries]) {
    if (ids.has(place.id)) throw new Error(`Place '${place.id}' is defined twice`);
    ids.add(place.id);
    requireDrivable(place, map);
  }
  return { depot, deliveries };
}

export function isInPlace(position: Vec2, { col, row, cols, rows }: Place): boolean {
  const tile = worldToTileFloat(position);
  return (
    tile.col >= col - 0.5 &&
    tile.col <= col + cols - 0.5 &&
    tile.row >= row - 0.5 &&
    tile.row <= row + rows - 0.5
  );
}

/** Fractional tile coordinates of the middle of a place. */
export function placeCentre({ col, row, cols, rows }: Place) {
  return { col: col + (cols - 1) / 2, row: row + (rows - 1) / 2 };
}

function requireDrivable({ id, col, row, cols, rows }: Place, map: CityMap): void {
  if (!(cols > 0 && rows > 0)) throw new Error(`Place '${id}' must cover at least one tile`);
  for (let r = row; r < row + rows; r++) {
    for (let c = col; c < col + cols; c++) {
      if (!map.isClearTile(c, r)) {
        throw new Error(`Place '${id}' covers the solid tile at col ${c}, row ${r}`);
      }
    }
  }
}
