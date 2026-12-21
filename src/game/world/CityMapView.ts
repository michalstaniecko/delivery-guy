import type Phaser from 'phaser';
import {
  TILE_HEIGHT,
  TILE_WIDTH,
  tileCenterToWorld,
  worldToScreen,
  type TileCoord,
} from '../../core/iso';
import {
  mapScreenBounds,
  type CityMap,
  type MapCell,
  type ScreenRect,
} from '../../core/map/cityMap';
import { roadCentreLines } from '../../core/map/roadMarkings';
import { tallSilhouette } from '../../core/map/tallShapes';
import { occludes, stepOccluderAlpha, type Silhouette } from '../../core/occlusion';
import { depthForWorld, GROUND_DEPTH } from './depth';
import { fillPolygon, type Point } from './drawing';
import { PALETTE } from './palette';
import { createTileTextures, TALL_GROUND_CENTRE_FROM_BOTTOM, TEXTURE_KEYS } from './tileTextures';

/** Height of the earth cut shown along the map's two front edges. */
const MAP_SKIRT_HEIGHT = 26;
const CENTRE_DASH_FRACTION = 0.42;
const CENTRE_LINE_WIDTH = 3;

/** Stable per-tile pseudo-random number, so variants don't change between runs. */
function tileHash(col: number, row: number): number {
  return (Math.imul(col + 1, 73856093) ^ Math.imul(row + 1, 19349663)) >>> 0;
}

function groundTextureKey(cell: MapCell, col: number, row: number): string {
  switch (cell.kind) {
    case 'road':
      return TEXTURE_KEYS.road;
    case 'sidewalk':
    case 'building':
      return TEXTURE_KEYS.sidewalk;
    case 'water':
      return TEXTURE_KEYS.water;
    case 'grass':
    case 'tree':
      return TEXTURE_KEYS.grass(tileHash(col, row) % TEXTURE_KEYS.grassVariants);
  }
}

function tallTextureKey(cell: MapCell, col: number, row: number): string | undefined {
  if (cell.kind === 'tree') return TEXTURE_KEYS.tree;
  if (cell.kind === 'building') {
    const wall = tileHash(row, col) % TEXTURE_KEYS.buildingWallVariants;
    return TEXTURE_KEYS.building(cell.floors, wall);
  }
  return undefined;
}

/** A building or tree: its image, and the outline used to tell when it hides the car. */
export interface TallObject {
  tile: TileCoord;
  image: Phaser.GameObjects.Image;
  silhouette: Silhouette;
}

/**
 * Draws a CityMap: flat ground baked into one RenderTexture, plus one depth-sorted
 * Image per building or tree. Objects are placed at screen = worldToScreen(world);
 * sort anything else that stands on the ground with `depthForWorld`.
 */
export class CityMapView {
  /** Screen-space area of the map's tiles, e.g. for camera bounds. */
  readonly screenBounds: ScreenRect;
  /** Everything drawn, including tree tops above the back edge and the earth skirt. */
  readonly cameraBounds: ScreenRect;
  readonly ground: Phaser.GameObjects.RenderTexture;
  readonly tallObjects: readonly TallObject[];

  constructor(scene: Phaser.Scene, map: CityMap) {
    createTileTextures(scene);
    this.screenBounds = mapScreenBounds(map);
    this.ground = this.bakeGround(scene, map);
    this.tallObjects = this.addTallObjects(scene, map);
    this.cameraBounds = drawnArea([this.ground, ...this.tallObjects.map(({ image }) => image)]);
  }

  destroy(): void {
    this.ground.destroy();
    for (const { image } of this.tallObjects) image.destroy();
  }

  /** Fades whatever hides `target`, and restores what no longer does. Call once per frame. */
  revealBehindTallObjects(target: Silhouette, dt: number): void {
    for (const { image, silhouette } of this.tallObjects) {
      image.setAlpha(stepOccluderAlpha(image.alpha, occludes(silhouette, target), dt));
    }
  }

  private bakeGround(scene: Phaser.Scene, map: CityMap): Phaser.GameObjects.RenderTexture {
    const { x, y, width, height } = this.screenBounds;
    const ground = scene.add
      .renderTexture(x, y, width, height + MAP_SKIRT_HEIGHT)
      .setOrigin(0)
      .setDepth(GROUND_DEPTH);
    for (const { col, row, cell } of map.tilesBackToFront()) {
      const screen = worldToScreen(tileCenterToWorld({ col, row }));
      ground.stamp(groundTextureKey(cell, col, row), undefined, screen.x - x, screen.y - y);
    }
    const overlay = scene.make.graphics({}, false);
    drawRoadCentreLines(overlay, map);
    drawMapSkirt(overlay, map);
    ground.draw(overlay, -x, -y);
    ground.render();
    overlay.destroy();
    return ground;
  }

  private addTallObjects(scene: Phaser.Scene, map: CityMap): TallObject[] {
    const objects: TallObject[] = [];
    for (const { col, row, cell } of map.tilesBackToFront()) {
      const key = tallTextureKey(cell, col, row);
      const world = tileCenterToWorld({ col, row });
      const outline = tallSilhouette(cell, world);
      if (!key || !outline) continue;
      const screen = worldToScreen(world);
      const image = scene.add.image(screen.x, screen.y, key);
      image.setOrigin(0.5, 1 - TALL_GROUND_CENTRE_FROM_BOTTOM / image.height);
      const depth = depthForWorld(world);
      image.setDepth(depth);
      objects.push({ tile: { col, row }, image, silhouette: { depth, outline } });
    }
    return objects;
  }
}

function drawnArea(objects: Phaser.GameObjects.Components.GetBounds[]): ScreenRect {
  const bounds = objects.map((object) => object.getBounds());
  const left = Math.min(...bounds.map((b) => b.left));
  const top = Math.min(...bounds.map((b) => b.top));
  const right = Math.max(...bounds.map((b) => b.right));
  const bottom = Math.max(...bounds.map((b) => b.bottom));
  return { x: left, y: top, width: right - left, height: bottom - top };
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
