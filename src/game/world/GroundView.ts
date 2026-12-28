import Phaser from 'phaser';
import { tileCenterToWorld, worldToScreen } from '../../core/iso';
import { mapScreenBounds, type CityMap } from '../../core/map/cityMap';
import { itemsIn, splitIntoChunks } from '../../core/map/mapChunks';
import { growRect, rectsOverlap, type ScreenRect } from '../../core/screenRect';
import type { GroundSheet } from '../../core/world/elements';
import { GROUND_MARGIN, groundCorners, type GroundCorner } from '../../core/world/groundCorners';
import { GROUND_DEPTH } from './depth';
import { GroundOverlay, TRAY_HEIGHT } from './groundOverlay';
import { GROUND_TEXTURE_KEY, WORLD_TEXTURE_KEY } from './worldAssets';

const CHUNK_SIZE = 1024;
/** Wide enough to cover a whole screen pixel when the camera is zoomed out. */
const CHUNK_OVERLAP = 4;
/** Far enough ahead that chunks are ready before they come into view, one per frame. */
const BAKE_MARGIN = 512;
/** Larger than BAKE_MARGIN, so driving back and forth does not bake the same chunk again. */
const RELEASE_MARGIN = 1024;
const SHADOW_ALPHA = 0.34;
const SHADOW_SIZE = CHUNK_SIZE + 2 * CHUNK_OVERLAP;

interface GroundChunk {
  area: ScreenRect;
  texture?: Phaser.GameObjects.RenderTexture | undefined;
}

interface GroundShadow {
  image: string;
  area: ScreenRect;
}

/**
 * The flat part of a map with the shadows of its buildings and trees, baked in chunks that exist
 * only near the camera. A single texture would exceed the GPU's size limit on larger maps.
 */
export class GroundView {
  readonly bounds: ScreenRect;
  private readonly chunks: GroundChunk[];
  private readonly corners: readonly GroundCorner[];
  private readonly shadows: readonly GroundShadow[];
  private readonly overlay: GroundOverlay;
  /** Shadows are gathered here first, as they do not add up where they overlap. */
  private readonly shade: Phaser.GameObjects.RenderTexture;

  constructor(
    private readonly scene: Phaser.Scene,
    map: CityMap,
    private readonly sheet: GroundSheet,
  ) {
    this.bounds = groundBounds(map);
    this.chunks = splitIntoChunks(this.bounds, CHUNK_SIZE, CHUNK_OVERLAP).map((area) => ({
      area,
    }));
    this.corners = groundCorners(map, sheet);
    this.shadows = groundShadows(scene, map);
    this.overlay = new GroundOverlay(scene, map);
    const size = { width: SHADOW_SIZE, height: SHADOW_SIZE };
    this.shade = scene.make.renderTexture(size, false).setOrigin(0).setAlpha(SHADOW_ALPHA);
    // Phones take the graphics card away from an app in the background, along with what is baked.
    const { RESTORE_WEBGL } = Phaser.Renderer.Events;
    scene.renderer.on(RESTORE_WEBGL, this.forgetBaked, this);
    scene.events.once('shutdown', () => {
      scene.renderer.off(RESTORE_WEBGL, this.forgetBaked, this);
      this.shade.destroy();
    });
  }

  private forgetBaked(): void {
    for (const chunk of this.chunks) {
      chunk.texture?.destroy();
      chunk.texture = undefined;
    }
  }

  /**
   * Bakes everything in view, and at most one more chunk ahead of it, as baking several
   * in one frame makes the game stutter.
   */
  showAround(view: ScreenRect): void {
    let mayBakeAhead = true;
    const bakeArea = growRect(view, BAKE_MARGIN);
    const keepArea = growRect(view, RELEASE_MARGIN);
    for (const chunk of this.chunks) {
      if (!chunk.texture && rectsOverlap(chunk.area, view)) {
        chunk.texture = this.bake(chunk.area);
      } else if (!chunk.texture && mayBakeAhead && rectsOverlap(chunk.area, bakeArea)) {
        chunk.texture = this.bake(chunk.area);
        mayBakeAhead = false;
      } else if (chunk.texture && !rectsOverlap(chunk.area, keepArea)) {
        chunk.texture.destroy();
        chunk.texture = undefined;
      }
    }
  }

  /** As sharp as the ground sheet, as the camera shows the world larger than one to one. */
  private bake(area: ScreenRect): Phaser.GameObjects.RenderTexture {
    const { pixelRatio } = this.sheet;
    const texture = this.scene.add
      .renderTexture(area.x, area.y, area.width * pixelRatio, area.height * pixelRatio)
      .setOrigin(0)
      .setScale(1 / pixelRatio)
      .setDepth(GROUND_DEPTH);
    for (const { frame, area: place } of itemsIn(this.corners, area)) {
      texture.stamp(
        GROUND_TEXTURE_KEY,
        frame,
        (place.x - area.x) * pixelRatio,
        (place.y - area.y) * pixelRatio,
        { originX: 0, originY: 0 },
      );
    }
    const paint = this.overlay.drawnFor(area).setScale(pixelRatio);
    texture.draw(paint, -area.x * pixelRatio, -area.y * pixelRatio);
    this.castShadows(area);
    texture.draw(this.shade.setScale(pixelRatio));
    texture.render();
    return texture;
  }

  private castShadows(area: ScreenRect): void {
    this.shade.clear();
    for (const { image, area: place } of itemsIn(this.shadows, area)) {
      this.shade.stamp(WORLD_TEXTURE_KEY, image, place.x - area.x, place.y - area.y, {
        originX: 0,
        originY: 0,
      });
    }
    this.shade.render();
  }
}

function groundBounds(map: CityMap): ScreenRect {
  const { x, y, width, height } = mapScreenBounds(map);
  return {
    x: x - GROUND_MARGIN.width,
    y: y - GROUND_MARGIN.height,
    width: width + 2 * GROUND_MARGIN.width,
    height: height + 2 * GROUND_MARGIN.height + TRAY_HEIGHT,
  };
}

function groundShadows(scene: Phaser.Scene, map: CityMap): GroundShadow[] {
  const shadows: GroundShadow[] = [];
  for (const { col, row, cell } of map.tilesBackToFront()) {
    const shadow = cell.object?.shadow;
    if (!shadow) continue;
    const { image, anchor } = shadow;
    const { x, y } = worldToScreen(tileCenterToWorld({ col, row }));
    const { width, height } = scene.textures.getFrame(WORLD_TEXTURE_KEY, image)!;
    shadows.push({ image, area: { x: x - anchor.x, y: y - anchor.y, width, height } });
  }
  return shadows;
}
