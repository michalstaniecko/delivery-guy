import type Phaser from 'phaser';
import { TILE_HEIGHT, TILE_WIDTH, tileCenterToWorld, worldToScreen } from '../../core/iso';
import type { CityMap } from '../../core/map/cityMap';
import { roadCentreLines, type Segment } from '../../core/map/roadMarkings';
import { growRect, rectsOverlap, type ScreenRect } from '../../core/screenRect';
import { fillPolygon, type Point } from './drawing';
import { PALETTE } from './palette';

/** Height of the earth cut shown along the map's two front edges. */
export const MAP_SKIRT_HEIGHT = 26;
const CENTRE_DASH_FRACTION = 0.42;
const CENTRE_LINE_WIDTH = 3;

interface Dash {
  from: Point;
  to: Point;
}

/** Draws what depends on the shape of the whole map rather than on a single tile. */
export class GroundOverlay {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly dashes: readonly Dash[];

  constructor(
    scene: Phaser.Scene,
    private readonly map: CityMap,
  ) {
    this.graphics = scene.make.graphics({}, false);
    this.dashes = roadCentreLines(map).map(toDash);
    scene.events.once('shutdown', () => this.graphics.destroy());
  }

  /** Drawn at map coordinates; leaves out what lies outside `area`, which is most of the map. */
  drawnFor(area: ScreenRect): Phaser.GameObjects.Graphics {
    this.graphics.clear();
    this.drawRoadCentreLines(area);
    drawMapSkirt(this.graphics, this.map, area);
    return this.graphics;
  }

  private drawRoadCentreLines(area: ScreenRect): void {
    this.graphics.lineStyle(CENTRE_LINE_WIDTH, PALETTE.roadCentreLine, 1);
    for (const { from, to } of this.dashes) {
      if (isNear(area, from)) this.graphics.lineBetween(from.x, from.y, to.x, to.y);
    }
  }
}

function toDash({ from, to }: Segment): Dash {
  const start = worldToScreen(from);
  const end = worldToScreen(to);
  const gap = (1 - CENTRE_DASH_FRACTION) / 2;
  const lerp = (t: number) => ({
    x: start.x + (end.x - start.x) * t,
    y: start.y + (end.y - start.y) * t,
  });
  return { from: lerp(gap), to: lerp(1 - gap) };
}

/** Whether something no larger than a tile, at `point`, may reach into `area`. */
function isNear(area: ScreenRect, { x, y }: Point): boolean {
  return rectsOverlap(growRect(area, TILE_WIDTH), { x, y, width: 0, height: 0 });
}

/** Earth cut-away under the front edges so the map reads as a diorama. */
function drawMapSkirt(g: Phaser.GameObjects.Graphics, map: CityMap, area: ScreenRect) {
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
    if (!isNear(area, centre)) continue;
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
    if (!isNear(area, centre)) continue;
    extrude(
      [
        { x: centre.x, y: centre.y + halfH },
        { x: centre.x + halfW, y: centre.y },
      ],
      PALETTE.mapSkirtRight,
    );
  }
}
