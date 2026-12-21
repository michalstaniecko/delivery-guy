import Phaser from 'phaser';
import { createCar, stepCar } from '../../core/car/carPhysics';
import type { CarInput, CarState } from '../../core/car/types';
import { tileCenterToWorld } from '../../core/iso';
import type { CityMap } from '../../core/map/cityMap';
import { loadLevel } from '../../core/map/level1';
import { PickupSprite, preloadPickup } from '../car/PickupSprite';
import { SpeedHud } from '../hud/SpeedHud';
import { exposeTestHook } from '../testHook';
import { CityMapView } from '../world/CityMapView';

const CAMERA_LERP = 0.12;

export class DrivingScene extends Phaser.Scene {
  private map!: CityMap;
  private car!: CarState;
  private pickup!: PickupSprite;
  private hud!: SpeedHud;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;

  constructor() {
    super('Driving');
  }

  preload(): void {
    preloadPickup(this);
  }

  create(): void {
    const { map, spawn } = loadLevel();
    this.map = map;
    this.car = createCar(tileCenterToWorld(spawn.tile), spawn.heading);

    const view = new CityMapView(this, map);
    this.pickup = new PickupSprite(this, this.car);
    this.hud = new SpeedHud(this);
    this.cursors = this.input.keyboard!.createCursorKeys();

    const { x, y, width, height } = view.screenBounds;
    this.cameras.main
      .setBounds(x, y, width, height)
      .startFollow(this.pickup, true, CAMERA_LERP, CAMERA_LERP);

    exposeTestHook({ getCar: () => this.car, map });
  }

  update(_time: number, deltaMs: number): void {
    this.car = stepCar(this.car, this.readInput(), deltaMs / 1000, this.map);
    this.pickup.show(this.car);
    this.hud.showSpeed(this.car.speed);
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
