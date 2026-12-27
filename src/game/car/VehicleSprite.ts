import Phaser from 'phaser';
import { usualPaint } from '../../core/car/paints';
import type { CarState } from '../../core/car/types';
import type { VehicleId } from '../../core/car/vehicles';
import { headingToFrame, worldToScreen } from '../../core/iso';
import { depthForWorld } from '../world/depth';
import { paintSprite } from './paintwork';

const textureKey = (id: VehicleId) => `vehicle-${id}`;

/** Layout shared by the Blender renders, see `public/assets/vehicles/*.meta.json`. */
const SHEET_FRAME_SIZE = 256;
/** One step is 2.8°, about what the car turns in a single 60 fps frame at full lock. */
const DIRECTION_COUNT = 128;
const GROUND_PIVOT = { x: 0.5, y: 158 / SHEET_FRAME_SIZE };
/** Scales the renders so each car matches the `length` of its `CarSpec` in world pixels. */
const DISPLAY_SCALE = 0.4;

/** Queues one car's sheet; each takes 32 MB on the GPU, so only cars in use are loaded. */
export function preloadVehicle(scene: Phaser.Scene, id: VehicleId): void {
  scene.load.spritesheet(textureKey(id), `assets/vehicles/${id}.webp`, {
    frameWidth: SHEET_FRAME_SIZE,
    frameHeight: SHEET_FRAME_SIZE,
  });
}

export function isVehicleLoaded(scene: Phaser.Scene, id: VehicleId): boolean {
  return scene.textures.exists(textureKey(id));
}

/** The pre-rendered car, kept in sync with a simulated `CarState`. */
export class VehicleSprite extends Phaser.GameObjects.Sprite {
  constructor(scene: Phaser.Scene, id: VehicleId, car: CarState) {
    super(scene, 0, 0, textureKey(id), 0);
    this.setOrigin(GROUND_PIVOT.x, GROUND_PIVOT.y).setScale(DISPLAY_SCALE);
    scene.add.existing(this);
    this.show(id, car);
  }

  /** Keeps the previous car's looks until the sheet of a newly chosen one arrives. */
  show(id: VehicleId, car: CarState, paint = usualPaint(id)): void {
    const wanted = textureKey(id);
    if (this.texture.key !== wanted && this.scene.textures.exists(wanted)) this.setTexture(wanted);
    if (this.texture.key === wanted && this.tint !== paint) paintSprite(this, paint);
    const screen = worldToScreen(car.position);
    this.setPosition(screen.x, screen.y);
    this.setFrame(headingToFrame(car.heading, DIRECTION_COUNT));
    this.setDepth(depthForWorld(car.position));
  }
}
