import type { MinimapProjection } from '../../core/hud/minimap';
import { TILE_HEIGHT, TILE_WIDTH, tileCenterToWorld } from '../../core/iso';
import type { CityMap } from '../../core/map/cityMap';
import type { ScreenRect } from '../../core/screenRect';
import type { MapCell } from '../../core/world/elements';

/** Muted, so that the targets stand out; the roads are the brightest, as they show the way. */
const GROUND_COLOURS: Readonly<Record<string, string>> = {
  roads: '#b9bcc4',
  sidewalks: '#55615a',
  water: '#3f7f9e',
};
const GRASS_COLOUR = '#3f6b45';
const BUILDING_COLOUR = '#7d7466';
/** Hides the thin gaps that smooth edges would leave between tiles. */
const OVERLAP = 0.4;

/** Draws the map without anything that moves, on a canvas whose corner lies at that of `area`. */
export function drawMinimapGround(
  context: CanvasRenderingContext2D,
  map: CityMap,
  { fromWorld, scale }: MinimapProjection,
  area: ScreenRect,
): void {
  const halfWidth = (TILE_WIDTH / 2) * scale + OVERLAP;
  const halfHeight = (TILE_HEIGHT / 2) * scale + OVERLAP;
  context.clearRect(0, 0, area.width, area.height);
  for (const { col, row, cell } of map.tilesBackToFront()) {
    const centre = fromWorld(tileCenterToWorld({ col, row }));
    const x = centre.x - area.x;
    const y = centre.y - area.y;
    context.fillStyle = colourOf(cell);
    context.beginPath();
    context.moveTo(x, y - halfHeight);
    context.lineTo(x + halfWidth, y);
    context.lineTo(x, y + halfHeight);
    context.lineTo(x - halfWidth, y);
    context.fill();
  }
}

function colourOf({ ground, object }: MapCell): string {
  if (object?.group === 'buildings') return BUILDING_COLOUR;
  return GROUND_COLOURS[ground.group] ?? GRASS_COLOUR;
}
