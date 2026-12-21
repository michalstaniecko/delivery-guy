import Phaser from 'phaser';
import { CAR_TUNING, createCar, stepCar } from '../../core/car/carPhysics';
import type { CarInput, CarState } from '../../core/car/types';
import { createShift, startShift, stepShift, type ShiftState } from '../../core/delivery/shift';
import { tileCenterToWorld } from '../../core/iso';
import type { Level } from '../../core/map/level';
import { carSilhouette } from '../../core/occlusion';
import { PickupSprite, preloadPickup } from '../car/PickupSprite';
import { DeliveryView } from '../delivery/DeliveryView';
import { showLoadError } from '../hud/loadError';
import { SpeedHud } from '../hud/SpeedHud';
import { exposeTestHook } from '../testHook';
import { CityMapView } from '../world/CityMapView';
import { createLevel, preloadWorld, requestedMapName } from '../world/worldAssets';

const CAMERA_LERP = 0.12;
const HANDS_OFF: CarInput = {
  accelerate: false,
  brakeOrReverse: false,
  steerLeft: false,
  steerRight: false,
};

export class DrivingScene extends Phaser.Scene {
  private readonly mapName = requestedMapName();
  private level!: Level;
  private car!: CarState;
  /** Undefined on a map without places, where there is nothing to deliver. */
  private shift: ShiftState | undefined;
  private deliveryView: DeliveryView | undefined;
  private view!: CityMapView;
  private pickup!: PickupSprite;
  private hud!: SpeedHud;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;

  constructor() {
    super('Driving');
  }

  preload(): void {
    preloadPickup(this);
    preloadWorld(this, this.mapName);
  }

  create(): void {
    try {
      this.startLevel(createLevel(this, this.mapName));
    } catch (error) {
      console.error(error);
      showLoadError(this, this.mapName, error);
      this.scene.pause();
    }
  }

  private startLevel(level: Level): void {
    const { map, places } = level;
    this.level = level;
    this.beginShift();

    this.view = new CityMapView(this, map);
    this.pickup = new PickupSprite(this, this.car);
    this.hud = new SpeedHud(this);
    const keyboard = this.input.keyboard!;
    this.cursors = keyboard.createCursorKeys();
    keyboard.on(`${Phaser.Input.Keyboard.Events.KEY_DOWN}R`, () => this.restart());
    if (places) this.deliveryView = new DeliveryView(this, places, () => this.restart());

    const { x, y, width, height } = this.view.cameraBounds;
    this.cameras.main
      .setBounds(x, y, width, height)
      .startFollow(this.pickup, true, CAMERA_LERP, CAMERA_LERP)
      .preRender();

    exposeTestHook({
      getCar: () => this.car,
      placeCar: (tile, heading) => {
        this.car = createCar(tileCenterToWorld(tile), heading);
      },
      getTallObjectAlpha: ({ col, row }) =>
        this.view.tallObjects.find(({ tile }) => tile.col === col && tile.row === row)?.image.alpha,
      getShift: () => this.shift,
      places,
      map,
    });
  }

  private beginShift(): void {
    const { spawn, places } = this.level;
    this.car = createCar(tileCenterToWorld(spawn.tile), spawn.heading);
    this.shift = places && createShift(places);
  }

  private restart(): void {
    this.beginShift();
    this.pickup.show(this.car);
    this.cameras.main.centerOn(this.pickup.x, this.pickup.y);
  }

  update(_time: number, deltaMs: number): void {
    // Slow frames are cut short for the car, so the shift clock must run at the same pace.
    const dt = Math.min(deltaMs / 1000, CAR_TUNING.maxFrameDt);
    const input = this.shift?.phase === 'finished' ? HANDS_OFF : this.readInput();
    this.car = stepCar(this.car, input, dt, this.level.map);
    this.updateShift(input, dt);
    this.pickup.show(this.car);
    this.view.update(this.cameras.main.worldView, carSilhouette(this.car), dt);
    this.hud.showSpeed(this.car.speed);
  }

  private updateShift(input: CarInput, dt: number): void {
    const { places } = this.level;
    if (!this.shift || !places) return;
    if (input.accelerate || input.brakeOrReverse) this.shift = startShift(this.shift);
    this.shift = stepShift(this.shift, this.car, places, dt);
    this.deliveryView?.update(this.shift, this.car);
  }

  private readInput(): CarInput {
    return {
      accelerate: this.cursors.up.isDown,
      brakeOrReverse: this.cursors.down.isDown,
      steerLeft: this.cursors.left.isDown,
      steerRight: this.cursors.right.isDown,
    };
  }
}
