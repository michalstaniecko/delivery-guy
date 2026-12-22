import Phaser from 'phaser';
import type { CarState } from '../../core/car/types';
import { VEHICLE_IDS, type VehicleId } from '../../core/car/vehicles';
import { headingToFrame, worldToScreen } from '../../core/iso';
import { depthForWorld } from '../world/depth';

const textureKey = (id: VehicleId) => `vehicle-${id}`;

/** Layout shared by the Blender renders, see `public/assets/vehicles/*.meta.json`. */
const SHEET_FRAME_SIZE = 256;
/** One step is 2.8°, about what the car turns in a single 60 fps frame at full lock. */
const DIRECTION_COUNT = 128;
const GROUND_PIVOT = { x: 0.5, y: 158 / SHEET_FRAME_SIZE };
/** Scales the renders so each car matches the `length` of its `CarSpec` in world pixels. */
const DISPLAY_SCALE = 0.4;

export function preloadVehicles(scene: Phaser.Scene): void {
  for (const id of VEHICLE_IDS) {
    scene.load.spritesheet(textureKey(id), `assets/vehicles/${id}.webp`, {
      frameWidth: SHEET_FRAME_SIZE,
      frameHeight: SHEET_FRAME_SIZE,
    });
  }
}

/** The pre-rendered car, kept in sync with a simulated `CarState`. */
export class VehicleSprite extends Phaser.GameObjects.Sprite {
  constructor(scene: Phaser.Scene, id: VehicleId, car: CarState) {
    super(scene, 0, 0, textureKey(id), 0);
    this.setOrigin(GROUND_PIVOT.x, GROUND_PIVOT.y).setScale(DISPLAY_SCALE);
    scene.add.existing(this);
    this.show(id, car);
  }

  show(id: VehicleId, car: CarState): void {
    const screen = worldToScreen(car.position);
    this.setPosition(screen.x, screen.y);
    this.setTexture(textureKey(id), headingToFrame(car.heading, DIRECTION_COUNT));
    this.setDepth(depthForWorld(car.position));
  }
}
