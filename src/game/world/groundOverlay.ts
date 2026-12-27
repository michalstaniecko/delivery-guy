import type Phaser from 'phaser';
import { TILE_WIDTH, tileCenterToWorld, worldToScreen } from '../../core/iso';
import type { CityMap } from '../../core/map/cityMap';
import { pedestrianCrossings, roadCentreLines, type Segment } from '../../core/map/roadMarkings';
import { growRect, rectsOverlap, type ScreenRect } from '../../core/screenRect';
import { wornFlecks, type WearStyle } from '../../core/wear';
import { fillPolygon, fillSmoothPolygon, type Point } from './drawing';
import { PALETTE } from './palette';

/** Height of the tray's sides, seen along the map's two front edges. */
export const TRAY_HEIGHT = 26;
const CENTRE_DASH_FRACTION = 0.42;
const CENTRE_LINE_WIDTH = 4;
const STRIPE_WEAR = { density: 1.6, size: [2, 11] } as const;
const CENTRE_LINE_WEAR = { density: 2.4, size: [2, 7] } as const;
/** Covers all of the ground drawn beyond the map, see `GROUND_MARGIN`, and its overlap. */
const RIM_WIDTH_IN_TILES = 0.54;

interface RoadPaint {
  corners: readonly Point[];
  worn: readonly Point[][];
}

/** Draws what depends on the shape of the whole map rather than on a single tile. */
export class GroundOverlay {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly roadPaint: readonly RoadPaint[];

  constructor(
    scene: Phaser.Scene,
    private readonly map: CityMap,
  ) {
    this.graphics = scene.make.graphics({}, false);
    this.roadPaint = [
      ...roadCentreLines(map).map((line) => wornPaint(toDash(line), CENTRE_LINE_WEAR)),
      ...pedestrianCrossings(map).map((stripe) =>
        wornPaint(stripe.map(worldToScreen), STRIPE_WEAR),
      ),
    ];
    scene.events.once('shutdown', () => this.graphics.destroy());
  }

  /** Drawn at map coordinates; leaves out road paint outside `area`, which is most of the map. */
  drawnFor(area: ScreenRect): Phaser.GameObjects.Graphics {
    this.graphics.clear();
    this.drawRoadPaint(area);
    drawTray(this.graphics, this.map);
    return this.graphics;
  }

  private drawRoadPaint(area: ScreenRect): void {
    for (const { corners, worn } of this.roadPaint) {
      if (!isNear(area, corners[0]!)) continue;
      fillSmoothPolygon(this.graphics, PALETTE.roadPaint, corners);
      for (const fleck of worn) fillPolygon(this.graphics, PALETTE.road, fleck);
    }
  }
}

const wornPaint = (corners: readonly Point[], style: WearStyle): RoadPaint => ({
  corners,
  worn: wornFlecks(corners, style),
});

/** Corners of the dash painted along a piece of the centre line. */
function toDash({ from, to }: Segment): Point[] {
  const start = worldToScreen(from);
  const end = worldToScreen(to);
  const gap = (1 - CENTRE_DASH_FRACTION) / 2;
  const lerp = (t: number) => ({
    x: start.x + (end.x - start.x) * t,
    y: start.y + (end.y - start.y) * t,
  });
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const beside = {
    x: (-(end.y - start.y) / length) * (CENTRE_LINE_WIDTH / 2),
    y: ((end.x - start.x) / length) * (CENTRE_LINE_WIDTH / 2),
  };
  const corner = (t: number, side: 1 | -1) => {
    const middle = lerp(t);
    return { x: middle.x + beside.x * side, y: middle.y + beside.y * side };
  };
  return [corner(gap, 1), corner(1 - gap, 1), corner(1 - gap, -1), corner(gap, -1)];
}

/** Whether something no larger than a tile, at `point`, may reach into `area`. */
function isNear(area: ScreenRect, { x, y }: Point): boolean {
  return rectsOverlap(growRect(area, TILE_WIDTH), { x, y, width: 0, height: 0 });
}

/** The map lies in a tin tray, like a toy city: a flat rim all around it and sides at the front. */
function drawTray(g: Phaser.GameObjects.Graphics, map: CityMap): void {
  const inner = mapCorners(map, 0);
  const outer = mapCorners(map, RIM_WIDTH_IN_TILES);
  drawRing(g, PALETTE.tray, inner, outer);
  drawRing(g, PALETTE.trayHighlight, inner, mapCorners(map, 0.06));
  drawRing(g, PALETTE.trayStripe, mapCorners(map, 0.22), mapCorners(map, 0.32));
  const [, right, bottom, left] = outer;
  drawSide(g, PALETTE.traySideLeft, left, bottom);
  drawSide(g, PALETTE.traySideRight, bottom, right);
}

type Corners = readonly [top: Point, right: Point, bottom: Point, left: Point];

/** Corners on screen of the map grown by `margin` tiles. */
function mapCorners({ cols, rows }: CityMap, margin: number): Corners {
  const near = -0.5 - margin;
  const right = cols - 0.5 + margin;
  const bottom = rows - 0.5 + margin;
  const toScreen = (col: number, row: number) => worldToScreen(tileCenterToWorld({ col, row }));
  return [
    toScreen(near, near),
    toScreen(right, near),
    toScreen(right, bottom),
    toScreen(near, bottom),
  ];
}

function drawRing(g: Phaser.GameObjects.Graphics, color: number, inner: Corners, outer: Corners) {
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    fillPolygon(g, color, [inner[i]!, outer[i]!, outer[next]!, inner[next]!]);
  }
}

function drawSide(g: Phaser.GameObjects.Graphics, color: number, from: Point, to: Point): void {
  fillPolygon(g, color, [
    from,
    to,
    { x: to.x, y: to.y + TRAY_HEIGHT },
    { x: from.x, y: from.y + TRAY_HEIGHT },
  ]);
}
