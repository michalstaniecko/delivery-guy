import Phaser from 'phaser';
import { createCar, stepCar } from '../../core/car/carPhysics';
import type { CarInput, CarState } from '../../core/car/types';
import { tileCenterToWorld } from '../../core/iso';
import type { CityMap } from '../../core/map/cityMap';
import type { Level } from '../../core/map/level';
import { carSilhouette } from '../../core/occlusion';
import { PickupSprite, preloadPickup } from '../car/PickupSprite';
import { showLoadError } from '../hud/loadError';
import { SpeedHud } from '../hud/SpeedHud';
import { exposeTestHook } from '../testHook';
import { CityMapView } from '../world/CityMapView';
import { createLevel, preloadWorld, requestedMapName } from '../world/worldAssets';

const CAMERA_LERP = 0.12;

export class DrivingScene extends Phaser.Scene {
  private readonly mapName = requestedMapName();
  private map!: CityMap;
  private car!: CarState;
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

  private startLevel({ map, spawn }: Level): void {
    this.map = map;
    this.car = createCar(tileCenterToWorld(spawn.tile), spawn.heading);

    this.view = new CityMapView(this, map);
    this.pickup = new PickupSprite(this, this.car);
    this.hud = new SpeedHud(this);
    this.cursors = this.input.keyboard!.createCursorKeys();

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
      map,
    });
  }

  update(_time: number, deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.car = stepCar(this.car, this.readInput(), dt, this.map);
    this.pickup.show(this.car);
    this.view.update(this.cameras.main.worldView, carSilhouette(this.car), dt);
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
