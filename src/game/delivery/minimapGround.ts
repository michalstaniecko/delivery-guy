import { TILE_SIDE, TILE_WIDTH, tileCenterToWorld, type Vec2 } from '../../core/iso';
import type { CityMap } from '../../core/map/cityMap';
import type { MapCell } from '../../core/world/elements';

/** Close to the colours in the game, so that the player recognizes the place. */
const GROUND_COLOURS: Readonly<Record<string, string>> = {
  roads: '#4d525e',
  sidewalks: '#e6decd',
  water: '#5fb2e0',
};
const GRASS_COLOUR = '#97cc74';
const BUILDING_COLOUR = '#bfa98a';
/** Hides the thin gaps that smooth edges would leave between tiles, in world pixels. */
const OVERLAP = 6;

export interface MinimapGround {
  image: HTMLCanvasElement;
  /** Image pixels per world pixel. */
  scale: number;
  /** World position of the image's top left corner. */
  origin: Vec2;
}

/** Draws the whole map from above once, to be moved under the car on every frame. */
export function drawMinimapGround(map: CityMap, scale: number): MinimapGround {
  const halfTile = TILE_WIDTH / 2;
  const origin = { x: -map.rows * halfTile, y: -halfTile };
  const image = document.createElement('canvas');
  image.width = image.height = Math.ceil((map.cols + map.rows) * halfTile * scale);
  const context = image.getContext('2d')!;
  const side = TILE_SIDE + OVERLAP;
  for (const { col, row, cell } of map.tilesBackToFront()) {
    const { x, y } = tileCenterToWorld({ col, row });
    context.setTransform(scale, 0, 0, scale, (x - origin.x) * scale, (y - origin.y) * scale);
    context.rotate(Math.PI / 4);
    context.fillStyle = colourOf(cell);
    context.fillRect(-side / 2, -side / 2, side, side);
  }
  return { image, scale, origin };
}

function colourOf({ ground, object }: MapCell): string {
  if (object?.group === 'buildings') return BUILDING_COLOUR;
  return GROUND_COLOURS[ground.group] ?? GRASS_COLOUR;
}
