import type Phaser from 'phaser';
import type { CarState } from '../../core/car/types';
import { SHIFT_RULES, type ShiftState } from '../../core/delivery/shift';
import { worldToScreen } from '../../core/iso';
import { HUD_DEPTH } from '../hud/hudStyle';
import { DELIVERY_COLOURS } from './deliveryStyle';

const WIDTH = 84;
const HEIGHT = 12;
const HEIGHT_ABOVE_CAR = 62;

/** Fills up over the car while parcels are loaded or handed over. */
export class ServiceBar {
  private readonly bar: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.bar = scene.add.graphics().setDepth(HUD_DEPTH - 1);
  }

  show(service: ShiftState['service'], car: CarState): void {
    this.bar.clear();
    if (!service) return;
    const { x, y } = worldToScreen(car.position);
    const progress = Math.min(service.seconds / SHIFT_RULES.serviceSeconds, 1);
    this.bar
      .setPosition(x - WIDTH / 2, y - HEIGHT_ABOVE_CAR)
      .fillStyle(DELIVERY_COLOURS.panel, 0.9)
      .fillRect(-3, -3, WIDTH + 6, HEIGHT + 6)
      .fillStyle(DELIVERY_COLOURS.star, 1)
      .fillRect(0, 0, WIDTH * progress, HEIGHT);
  }
}
