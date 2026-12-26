import type { CityMap } from './cityMap';

/** Tiles that belong together because no street divides them. */
export interface CityBlock {
  left: number;
  top: number;
  cols: number;
  rows: number;
  tiles: readonly { col: number; row: number }[];
}

export function findCityBlocks(map: CityMap): CityBlock[] {
  const seen = new Set<string>();
  const blocks: CityBlock[] = [];
  for (const { col, row } of map.tilesBackToFront()) {
    if (map.isRoad(col, row) || seen.has(`${col},${row}`)) continue;
    blocks.push(collectBlock(map, col, row, seen));
  }
  return blocks;
}

/** Whether the block has no notches, so that it can be drawn as one rectangle. */
export function isRectangular({ cols, rows, tiles }: CityBlock): boolean {
  return tiles.length === cols * rows;
}

function collectBlock(map: CityMap, col: number, row: number, seen: Set<string>): CityBlock {
  const tiles = [{ col, row }];
  seen.add(`${col},${row}`);
  // Grows while it is walked through.
  for (const tile of tiles) {
    for (const [colStep, rowStep] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const next = { col: tile.col + colStep, row: tile.row + rowStep };
      const key = `${next.col},${next.row}`;
      if (seen.has(key) || !map.cellAt(next.col, next.row) || map.isRoad(next.col, next.row)) {
        continue;
      }
      seen.add(key);
      tiles.push(next);
    }
  }
  const left = Math.min(...tiles.map((tile) => tile.col));
  const top = Math.min(...tiles.map((tile) => tile.row));
  const cols = Math.max(...tiles.map((tile) => tile.col)) - left + 1;
  const rows = Math.max(...tiles.map((tile) => tile.row)) - top + 1;
  return { left, top, cols, rows, tiles };
}
