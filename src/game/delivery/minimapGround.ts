import { findCityBlocks, isRectangular } from '../../core/map/cityBlocks';
import type { CityMap } from '../../core/map/cityMap';
import { traceRoundedRect } from './traceRoundedRect';

const PIXELS_PER_TILE = 16;
/** In tiles. */
const BLOCK_CORNER_RADIUS = 1.1;
/** Hides the thin gaps between neighbouring tiles. */
const OVERLAP = 0.04;
const COLOURS = { street: '#ffffff', water: '#5fb4e6' } as const;

/** Streets and water of the whole map along its grid, transparent elsewhere. */
export interface MinimapGround {
  image: HTMLCanvasElement;
  pixelsPerTile: number;
}

export function drawMinimapGround(map: CityMap): MinimapGround {
  const image = document.createElement('canvas');
  image.width = map.cols * PIXELS_PER_TILE;
  image.height = map.rows * PIXELS_PER_TILE;
  const context = image.getContext('2d')!;
  context.scale(PIXELS_PER_TILE, PIXELS_PER_TILE);
  const fillTiles = (isWanted: (col: number, row: number) => boolean) => {
    for (const { col, row } of map.tilesBackToFront()) {
      if (isWanted(col, row)) context.fillRect(col, row, 1 + OVERLAP, 1 + OVERLAP);
    }
  };
  context.fillStyle = COLOURS.street;
  fillTiles((col, row) => map.isRoad(col, row));
  roundCorners(context, map);
  // Under the streets, so that they cross it as bridges.
  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = COLOURS.water;
  fillTiles((col, row) => map.cellAt(col, row)?.ground.group === 'water');
  return { image, pixelsPerTile: PIXELS_PER_TILE };
}

/** Lets the streets into the corners of the blocks between them. */
function roundCorners(context: CanvasRenderingContext2D, map: CityMap): void {
  for (const block of findCityBlocks(map).filter(isRectangular)) {
    const { left, top, cols, rows } = block;
    context.fillRect(left, top, cols, rows);
    context.save();
    context.globalCompositeOperation = 'destination-out';
    context.beginPath();
    traceRoundedRect(context, { x: left, y: top, width: cols, height: rows }, BLOCK_CORNER_RADIUS);
    context.fill();
    context.restore();
  }
}
