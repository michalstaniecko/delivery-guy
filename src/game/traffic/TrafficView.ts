import type Phaser from 'phaser';
import { trafficPaint } from '../../core/car/paints';
import { worldToScreen } from '../../core/iso';
import { carSilhouette, depthBeside, type Silhouette } from '../../core/occlusion';
import { growRect, rectsOverlap, type ScreenRect } from '../../core/screenRect';
import type { TrafficVehicle } from '../../core/traffic/trafficVehicle';
import { VehicleSprite } from '../car/VehicleSprite';

/** More than half of the largest frame, so that no vehicle pops up at the edge of the window. */
const VIEW_MARGIN = 128;

/** What there is to see of a vehicle, whoever drives it. */
export type DrawnVehicle = Pick<TrafficVehicle, 'id' | 'kind' | 'car'>;

/** Draws the traffic near the camera, with one sprite for each vehicle. */
export class TrafficView {
  private readonly sprites = new Map<number, VehicleSprite>();

  constructor(private readonly scene: Phaser.Scene) {}

  /** Call once per frame; `player` decides which vehicles are in front of the player's car. */
  update(vehicles: readonly DrawnVehicle[], view: ScreenRect, player: Silhouette): void {
    this.removeSpritesWithout(vehicles);
    const shownArea = growRect(view, VIEW_MARGIN);
    for (const vehicle of vehicles) {
      const { id, kind, car } = vehicle;
      const sprite = this.sprites.get(id) ?? this.addSprite(id);
      const position = worldToScreen(car.position);
      if (!rectsOverlap(shownArea, { ...position, width: 0, height: 0 })) {
        sprite.hide();
        continue;
      }
      sprite.show(kind.id, car, trafficPaint(kind.id, id));
      const depth = depthBeside(carSilhouette(car, kind.spec), player);
      // Setting a depth makes Phaser sort the whole scene again, even when nothing changed.
      if (sprite.depth !== depth) sprite.setDepth(depth);
    }
  }

  private addSprite(id: number): VehicleSprite {
    const sprite = new VehicleSprite(this.scene);
    this.sprites.set(id, sprite);
    return sprite;
  }

  private removeSpritesWithout(vehicles: readonly DrawnVehicle[]): void {
    const ids = new Set(vehicles.map(({ id }) => id));
    for (const [id, sprite] of this.sprites) {
      if (ids.has(id)) continue;
      sprite.destroy();
      this.sprites.delete(id);
    }
  }
}
