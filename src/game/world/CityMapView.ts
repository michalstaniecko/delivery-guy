import type Phaser from 'phaser';
import { tileCenterToWorld, worldToScreen, type TileCoord } from '../../core/iso';
import type { CityMap } from '../../core/map/cityMap';
import {
  depthBeside,
  objectSilhouette,
  occludes,
  stepOccluderAlpha,
  type Silhouette,
} from '../../core/occlusion';
import { growRect, rectsOverlap, type ScreenRect } from '../../core/screenRect';
import { pickVariant, type GroundSheet, type ObjectElement } from '../../core/world/elements';
import { GroundView } from './GroundView';
import { WORLD_TEXTURE_KEY } from './worldAssets';

/** Objects are shown slightly before the camera reaches them, as it moves after the update. */
const OBJECT_VIEW_MARGIN = 128;

/** A building or tree: its image, and the outline used to tell when it hides the car. */
export interface TallObject {
  tile: TileCoord;
  image: Phaser.GameObjects.Image;
  imageArea: ScreenRect;
  silhouette: Silhouette;
}

/**
 * Draws a CityMap: flat ground, plus one depth-sorted Image per building or tree.
 * Objects are placed at screen = worldToScreen(world); sort anything else that
 * stands on the ground with `depthForWorld`.
 */
export class CityMapView {
  /** Everything drawn, including tree tops above the back edge and the tray. */
  readonly cameraBounds: ScreenRect;
  readonly tallObjects: readonly TallObject[];
  private readonly ground: GroundView;

  constructor(scene: Phaser.Scene, map: CityMap, groundSheet: GroundSheet) {
    this.ground = new GroundView(scene, map, groundSheet);
    this.tallObjects = addTallObjects(scene, map);
    this.cameraBounds = enclosingRect([
      this.ground.bounds,
      ...this.tallObjects.map(({ imageArea }) => imageArea),
    ]);
  }

  /**
   * Draws what is near `view`, fading whatever hides `target` and restoring what no
   * longer does. Call once per frame.
   */
  update(view: ScreenRect, target: Silhouette, dt: number): void {
    this.ground.showAround(view);
    const shownArea = growRect(view, OBJECT_VIEW_MARGIN);
    for (const { image, imageArea, silhouette } of this.tallObjects) {
      const visible = rectsOverlap(imageArea, shownArea);
      image.setVisible(visible);
      if (!visible) {
        image.setAlpha(1);
        continue;
      }
      const depth = depthBeside(silhouette, target);
      // Setting a depth makes Phaser sort the whole scene again, even when nothing changed.
      if (image.depth !== depth) image.setDepth(depth);
      image.setAlpha(
        stepOccluderAlpha(image.alpha, occludes({ ...silhouette, depth }, target), dt),
      );
    }
  }
}

function addTallObjects(scene: Phaser.Scene, map: CityMap): TallObject[] {
  const objects: TallObject[] = [];
  for (const { col, row, cell } of map.tilesBackToFront()) {
    if (cell.object) objects.push(addTallObject(scene, cell.object, { col, row }));
  }
  return objects;
}

function addTallObject(scene: Phaser.Scene, element: ObjectElement, tile: TileCoord): TallObject {
  const world = tileCenterToWorld(tile);
  const screen = worldToScreen(world);
  const silhouette = objectSilhouette(element, world);
  const { anchor, images, pixelRatio } = element;
  const frame = pickVariant(images, tile.row, tile.col);
  const image = scene.add.image(screen.x, screen.y, WORLD_TEXTURE_KEY, frame);
  image
    .setScale(1 / pixelRatio)
    .setOrigin(anchor.x / image.displayWidth, anchor.y / image.displayHeight)
    .setDepth(silhouette.depth);
  const imageArea = {
    x: screen.x - anchor.x,
    y: screen.y - anchor.y,
    width: image.displayWidth,
    height: image.displayHeight,
  };
  return { tile, image, imageArea, silhouette };
}

function enclosingRect(rects: readonly ScreenRect[]): ScreenRect {
  let { x: left, y: top } = rects[0]!;
  let right = left;
  let bottom = top;
  for (const { x, y, width, height } of rects) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + width);
    bottom = Math.max(bottom, y + height);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}
