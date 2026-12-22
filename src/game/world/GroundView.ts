import type Phaser from 'phaser';
import { tileCenterToWorld, worldToScreen } from '../../core/iso';
import { mapScreenBounds, type CityMap } from '../../core/map/cityMap';
import { splitIntoChunks, type MapChunk } from '../../core/map/mapChunks';
import { growRect, rectsOverlap, type ScreenRect } from '../../core/screenRect';
import { pickImage } from '../../core/world/elements';
import { GROUND_DEPTH } from './depth';
import { drawGroundOverlay, MAP_SKIRT_HEIGHT } from './groundOverlay';

const CHUNK_SIZE = 1024;
/** Ground images are this much larger than a tile on each side so neighbours overlap without seams. */
const GROUND_IMAGE_OVERLAP = 2;
/** Wide enough to cover a whole screen pixel when the camera is zoomed out. */
const CHUNK_OVERLAP = 2;
const BAKE_MARGIN = 256;
/** Larger than BAKE_MARGIN, so driving back and forth does not bake the same chunk again. */
const RELEASE_MARGIN = 1024;

interface GroundChunk extends MapChunk {
  texture?: Phaser.GameObjects.RenderTexture | undefined;
}

/**
 * The flat part of a map, baked in chunks that exist only near the camera. A single
 * texture would exceed the GPU's size limit on larger maps.
 */
export class GroundView {
  readonly bounds: ScreenRect;
  private readonly chunks: GroundChunk[];
  private readonly overlay: Phaser.GameObjects.Graphics;

  constructor(
    private readonly scene: Phaser.Scene,
    map: CityMap,
  ) {
    const tiles = mapScreenBounds(map);
    this.bounds = { ...tiles, height: tiles.height + MAP_SKIRT_HEIGHT };
    this.chunks = splitIntoChunks(
      map,
      this.bounds,
      CHUNK_SIZE,
      GROUND_IMAGE_OVERLAP,
      CHUNK_OVERLAP,
    );
    this.overlay = scene.make.graphics({}, false);
    drawGroundOverlay(this.overlay, map);
  }

  showAround(view: ScreenRect): void {
    const bakeArea = growRect(view, BAKE_MARGIN);
    const keepArea = growRect(view, RELEASE_MARGIN);
    for (const chunk of this.chunks) {
      if (!chunk.texture && rectsOverlap(chunk.area, bakeArea)) {
        chunk.texture = this.bake(chunk);
      } else if (chunk.texture && !rectsOverlap(chunk.area, keepArea)) {
        chunk.texture.destroy();
        chunk.texture = undefined;
      }
    }
  }

  private bake({ area, tiles }: MapChunk): Phaser.GameObjects.RenderTexture {
    const texture = this.scene.add
      .renderTexture(area.x, area.y, area.width, area.height)
      .setOrigin(0)
      .setDepth(GROUND_DEPTH);
    for (const { col, row, cell } of tiles) {
      const screen = worldToScreen(tileCenterToWorld({ col, row }));
      const image = pickImage(cell.ground, col, row);
      texture.stamp(image, undefined, screen.x - area.x, screen.y - area.y);
    }
    texture.draw(this.overlay, -area.x, -area.y);
    texture.render();
    return texture;
  }
}
