import type Phaser from 'phaser';
import { TILE_HEIGHT, TILE_WIDTH, tileCenterToWorld, worldToScreen } from '../../core/iso';
import type { CityMap } from '../../core/map/cityMap';
import { roadCentreLines } from '../../core/map/roadMarkings';
import { fillPolygon, type Point } from './drawing';
import { PALETTE } from './palette';

/** Height of the earth cut shown along the map's two front edges. */
export const MAP_SKIRT_HEIGHT = 26;
const CENTRE_DASH_FRACTION = 0.42;
const CENTRE_LINE_WIDTH = 3;

/** Draws what depends on the shape of the whole map rather than on a single tile. */
export function drawGroundOverlay(g: Phaser.GameObjects.Graphics, map: CityMap): void {
  drawRoadCentreLines(g, map);
  drawMapSkirt(g, map);
}

function drawRoadCentreLines(g: Phaser.GameObjects.Graphics, map: CityMap) {
  g.lineStyle(CENTRE_LINE_WIDTH, PALETTE.roadCentreLine, 1);
  const gap = (1 - CENTRE_DASH_FRACTION) / 2;
  for (const { from, to } of roadCentreLines(map)) {
    const start = worldToScreen(from);
    const end = worldToScreen(to);
    const lerp = (t: number) => ({
      x: start.x + (end.x - start.x) * t,
      y: start.y + (end.y - start.y) * t,
    });
    const dashStart = lerp(gap);
    const dashEnd = lerp(1 - gap);
    g.lineBetween(dashStart.x, dashStart.y, dashEnd.x, dashEnd.y);
  }
}

/** Earth cut-away under the front edges so the map reads as a diorama. */
function drawMapSkirt(g: Phaser.GameObjects.Graphics, map: CityMap) {
  const halfW = TILE_WIDTH / 2;
  const halfH = TILE_HEIGHT / 2;
  const extrude = (top: Point[], color: number) => {
    const [a, b] = top as [Point, Point];
    fillPolygon(g, color, [
      a,
      b,
      { x: b.x, y: b.y + MAP_SKIRT_HEIGHT },
      { x: a.x, y: a.y + MAP_SKIRT_HEIGHT },
    ]);
    g.lineStyle(3, PALETTE.mapSkirtLip, 1);
    g.lineBetween(a.x, a.y + 1, b.x, b.y + 1);
  };
  for (let col = 0; col < map.cols; col++) {
    const centre = worldToScreen(tileCenterToWorld({ col, row: map.rows - 1 }));
    extrude(
      [
        { x: centre.x - halfW, y: centre.y },
        { x: centre.x, y: centre.y + halfH },
      ],
      PALETTE.mapSkirtLeft,
    );
  }
  for (let row = 0; row < map.rows; row++) {
    const centre = worldToScreen(tileCenterToWorld({ col: map.cols - 1, row }));
    extrude(
      [
        { x: centre.x, y: centre.y + halfH },
        { x: centre.x + halfW, y: centre.y },
      ],
      PALETTE.mapSkirtRight,
    );
  }
}
