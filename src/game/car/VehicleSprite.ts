import Phaser from 'phaser';
import { usualPaint } from '../../core/car/paints';
import type { Damage } from '../../core/car/damage';
import type { CarState } from '../../core/car/types';
import type { VehicleId } from '../../core/car/vehicles';
import { headingToFrame, worldToScreen } from '../../core/iso';
import { depthForWorld } from '../world/depth';
import { dentSprite, paintSprite } from './paintwork';
import { preloadSheet, VEHICLE_DIRECTIONS } from './vehicleSheets';

const textureKey = (id: VehicleId) => `vehicle-${id}`;

/** Layout shared by the Blender renders, see `public/assets/vehicles/*.meta.json`. */
const SHEET_FRAME_SIZE = 256;
const GROUND_PIVOT = { x: 0.5, y: 158 / SHEET_FRAME_SIZE };
/** Scales the renders so each car matches the `length` of its `CarSpec` in world pixels. */
const DISPLAY_SCALE = 0.4;

/** Queues one car's sheet; each takes 40 MB on the GPU, so only cars in use are loaded. */
export function preloadVehicle(scene: Phaser.Scene, id: VehicleId): void {
  preloadSheet(scene, textureKey(id), `assets/vehicles/${id}`, SHEET_FRAME_SIZE);
}

export function isVehicleLoaded(scene: Phaser.Scene, id: VehicleId): boolean {
  return scene.textures.exists(textureKey(id));
}

/** The pre-rendered car, kept in sync with a simulated `CarState`. */
export class VehicleSprite extends Phaser.GameObjects.Sprite {
  private dented: { id: VehicleId; damage: Damage } | undefined;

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
    if (this.texture.key === wanted) this.showDamage(id, car.damage);
    const screen = worldToScreen(car.position);
    this.setPosition(screen.x, screen.y);
    this.setFrame(headingToFrame(car.heading, VEHICLE_DIRECTIONS));
    this.setDepth(depthForWorld(car.position));
  }

  private showDamage(id: VehicleId, damage: Damage): void {
    if (this.dented?.id === id && this.dented.damage === damage) return;
    this.dented = { id, damage };
    dentSprite(this, id, damage);
  }
}
