import type Phaser from 'phaser';
import { trafficPaint } from '../../core/car/paints';
import { SIMULATION } from '../../core/car/simulation';
import { headingToFrame, worldToScreen } from '../../core/iso';
import { carSilhouette, depthBeside, type Silhouette } from '../../core/occlusion';
import { growRect, rectsOverlap, type ScreenRect } from '../../core/screenRect';
import type { TrafficKindId } from '../../core/traffic/trafficKinds';
import type { TrafficVehicle } from '../../core/traffic/trafficVehicle';
import type { Damage } from '../../core/car/damage';
import { dentSprite, paintSprite } from '../car/paintwork';
import { VEHICLE_DIRECTIONS } from '../car/vehicleSheets';
import { FRAME_PIXELS_PER_METRE, groundPivot, trafficTextureKey } from './trafficSheets';

/** More than half of the largest frame, so that no vehicle pops up at the edge of the window. */
const VIEW_MARGIN = 128;
const DISPLAY_SCALE = SIMULATION.pixelsPerMetre / FRAME_PIXELS_PER_METRE;

/** What there is to see of a vehicle, whoever drives it. */
export type DrawnVehicle = Pick<TrafficVehicle, 'id' | 'kind' | 'car'>;

/** Draws the traffic near the camera, with one sprite for each vehicle. */
export class TrafficView {
  private readonly sprites = new Map<number, Phaser.GameObjects.Sprite>();

  private readonly shownDamage = new WeakMap<Phaser.GameObjects.Sprite, Damage>();

  constructor(private readonly scene: Phaser.Scene) {}

  /** Call once per frame; `player` decides which vehicles are in front of the player's car. */
  update(vehicles: readonly DrawnVehicle[], view: ScreenRect, player: Silhouette): void {
    this.removeSpritesWithout(vehicles);
    const shownArea = growRect(view, VIEW_MARGIN);
    for (const vehicle of vehicles) {
      const { id, kind, car } = vehicle;
      const sprite = this.sprites.get(id) ?? this.addSprite(id, kind.id);
      const screen = worldToScreen(car.position);
      const isShown = rectsOverlap(shownArea, { ...screen, width: 0, height: 0 });
      sprite.setVisible(isShown);
      if (!isShown) continue;
      sprite.setPosition(screen.x, screen.y);
      sprite.setFrame(headingToFrame(car.heading, VEHICLE_DIRECTIONS));
      this.showDamage(sprite, vehicle);
      const depth = depthBeside(carSilhouette(car, kind.spec), player);
      // Setting a depth makes Phaser sort the whole scene again, even when nothing changed.
      if (sprite.depth !== depth) sprite.setDepth(depth);
    }
  }

  private showDamage(sprite: Phaser.GameObjects.Sprite, { kind, car }: DrawnVehicle): void {
    if (this.shownDamage.get(sprite) === car.damage) return;
    this.shownDamage.set(sprite, car.damage);
    dentSprite(sprite, kind.id, car.damage);
  }

  private addSprite(id: number, kind: TrafficKindId): Phaser.GameObjects.Sprite {
    const pivot = groundPivot(kind);
    const sprite = this.scene.add
      .sprite(0, 0, trafficTextureKey(kind), 0)
      .setOrigin(pivot.x, pivot.y)
      .setScale(DISPLAY_SCALE);
    paintSprite(sprite, trafficPaint(kind, id));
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
