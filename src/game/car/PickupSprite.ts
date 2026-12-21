import Phaser from 'phaser';
import type { CarState } from '../../core/car/types';
import { headingToFrame, worldToScreen } from '../../core/iso';
import { depthForWorld } from '../world/depth';

export const PICKUP_TEXTURE_KEY = 'pickup';
export const PICKUP_SHEET_URL = 'assets/vehicles/pickup.webp';

/** Layout of the Blender render, see `public/assets/vehicles/pickup.meta.json`. */
const SHEET_FRAME_SIZE = 256;
/** One step is 2.8°, about what the car turns in a single 60 fps frame at full lock. */
const DIRECTION_COUNT = 128;
const GROUND_PIVOT = { x: 0.5, y: 158 / SHEET_FRAME_SIZE };
/** Scales the render so the pickup matches `CAR_TUNING.carLength` in world pixels. */
const DISPLAY_SCALE = 0.4;

export function preloadPickup(scene: Phaser.Scene): void {
  scene.load.spritesheet(PICKUP_TEXTURE_KEY, PICKUP_SHEET_URL, {
    frameWidth: SHEET_FRAME_SIZE,
    frameHeight: SHEET_FRAME_SIZE,
  });
}

/** The pre-rendered pickup, kept in sync with a simulated `CarState`. */
export class PickupSprite extends Phaser.GameObjects.Sprite {
  constructor(scene: Phaser.Scene, car: CarState) {
    super(scene, 0, 0, PICKUP_TEXTURE_KEY, 0);
    this.setOrigin(GROUND_PIVOT.x, GROUND_PIVOT.y).setScale(DISPLAY_SCALE);
    scene.add.existing(this);
    this.show(car);
  }

  show(car: CarState): void {
    const screen = worldToScreen(car.position);
    this.setPosition(screen.x, screen.y);
    this.setFrame(headingToFrame(car.heading, DIRECTION_COUNT));
    this.setDepth(depthForWorld(car.position));
  }
}
