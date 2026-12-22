import { TILE_HEIGHT, TILE_WIDTH, tileCenterToWorld, worldToScreen, type TileCoord } from '../iso';
import { growRect, type ScreenRect } from '../screenRect';
import type { MapCell } from '../world/elements';
import type { CityMap } from './cityMap';

/** A rectangular piece of the drawn ground and the tiles visible in it, back to front. */
export interface MapChunk {
  area: ScreenRect;
  tiles: (TileCoord & { cell: MapCell })[];
}

/**
 * Cuts `bounds` into chunks every `chunkSize`, each grown by `chunkOverlap` on all sides
 * so that no background shows between them at any zoom. A tile that crosses a border
 * belongs to every chunk it touches; `tileOverlap` is how far tile images reach beyond
 * their diamond.
 */
export function splitIntoChunks(
  map: CityMap,
  bounds: ScreenRect,
  chunkSize: number,
  tileOverlap: number,
  chunkOverlap: number,
): MapChunk[] {
  const columns = Math.ceil(bounds.width / chunkSize);
  const rows = Math.ceil(bounds.height / chunkSize);
  const chunks = Array.from({ length: columns * rows }, (_, index): MapChunk => {
    const left = (index % columns) * chunkSize;
    const top = Math.floor(index / columns) * chunkSize;
    return {
      area: growRect(
        {
          x: bounds.x + left,
          y: bounds.y + top,
          width: Math.min(chunkSize, bounds.width - left),
          height: Math.min(chunkSize, bounds.height - top),
        },
        chunkOverlap,
      ),
      tiles: [],
    };
  });

  const halfWidth = TILE_WIDTH / 2 + tileOverlap + chunkOverlap;
  const halfHeight = TILE_HEIGHT / 2 + tileOverlap + chunkOverlap;
  const chunkIndex = (offset: number, count: number) =>
    Math.min(Math.max(Math.floor(offset / chunkSize), 0), count - 1);
  for (const tile of map.tilesBackToFront()) {
    const centre = worldToScreen(tileCenterToWorld(tile));
    const x = centre.x - bounds.x;
    const y = centre.y - bounds.y;
    const lastColumn = chunkIndex(x + halfWidth, columns);
    const lastRow = chunkIndex(y + halfHeight, rows);
    for (let row = chunkIndex(y - halfHeight, rows); row <= lastRow; row++) {
      for (let column = chunkIndex(x - halfWidth, columns); column <= lastColumn; column++) {
        chunks[row * columns + column]!.tiles.push(tile);
      }
    }
  }
  return chunks;
}
