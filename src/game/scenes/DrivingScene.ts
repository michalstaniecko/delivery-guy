import Phaser from 'phaser';
import { createCar, stepCar } from '../../core/car/carPhysics';
import { PICKUP } from '../../core/car/carSpec';
import { SIMULATION } from '../../core/car/simulation';
import type { CarInput, CarState } from '../../core/car/types';
import { isNewBest } from '../../core/delivery/bestResult';
import { scoreShift } from '../../core/delivery/score';
import { createShift, startShift, stepShift, type ShiftState } from '../../core/delivery/shift';
import { tileCenterToWorld } from '../../core/iso';
import type { Level } from '../../core/map/level';
import { carSilhouette } from '../../core/occlusion';
import { CAMERA_ZOOM, type Settings } from '../../core/settings/settings';
import { GameMenu } from '../../ui/GameMenu';
import { PickupSprite, preloadPickup } from '../car/PickupSprite';
import { DeliveryView } from '../delivery/DeliveryView';
import { showLoadError } from '../hud/loadError';
import { SpeedHud } from '../hud/SpeedHud';
import { loadBestResult, loadSettings, saveBestResult, saveSettings } from '../playerData';
import { exposeTestHook } from '../testHook';
import { CityMapView } from '../world/CityMapView';
import { createLevel, preloadWorld, requestedMapName } from '../world/worldAssets';
import { HudScene } from './HudScene';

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
  private readonly carSpec = PICKUP;
  private car!: CarState;
  /** Undefined on a map without places, where there is nothing to deliver. */
  private shift: ShiftState | undefined;
  private deliveryView: DeliveryView | undefined;
  private view!: CityMapView;
  private pickup!: PickupSprite;
  private hud!: SpeedHud;
  private menu!: GameMenu;
  private settings = loadSettings();
  /** Kept here too, as the browser may refuse to store it. */
  private best = loadBestResult(this.mapName);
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
    const hudScene = this.scene.get(HudScene.KEY);
    this.level = level;
    this.beginShift();

    this.view = new CityMapView(this, map);
    this.pickup = new PickupSprite(this, this.car);
    this.hud = new SpeedHud(hudScene);
    const keyboard = this.input.keyboard!;
    this.cursors = keyboard.createCursorKeys();
    keyboard.on(`${Phaser.Input.Keyboard.Events.KEY_DOWN}R`, () => this.restart());
    if (places) this.deliveryView = new DeliveryView(this, hudScene, places);

    const { x, y, width, height } = this.view.cameraBounds;
    this.cameras.main
      .setBounds(x, y, width, height)
      .startFollow(this.pickup, true, CAMERA_LERP, CAMERA_LERP);
    this.menu = this.createMenu();
    this.applySettings(this.settings);
    this.frameCar();
    this.jumpToCar();
    this.cameras.main.preRender();

    exposeTestHook({
      getCar: () => this.car,
      placeCar: (tile, heading, speed = 0) => {
        this.car = { ...createCar(tileCenterToWorld(tile), heading), speed };
      },
      getTallObjectAlpha: ({ col, row }) =>
        this.view.tallObjects.find(({ tile }) => tile.col === col && tile.row === row)?.image.alpha,
      getShift: () => this.shift,
      getWaypoints: () => this.deliveryView?.waypoints ?? [],
      getZoom: () => this.cameras.main.zoom,
      places,
      map,
    });
  }

  private createMenu(): GameMenu {
    return new GameMenu({
      parcelCount: this.level.places?.deliveries.length,
      settings: this.settings,
      best: this.best,
      onSettingsChange: (settings) => {
        saveSettings(settings);
        this.applySettings(settings);
      },
      onRestart: () => this.restart(),
      onToggle: (isOpen) => this.handKeyboardTo(isOpen ? 'menu' : 'car'),
    });
  }

  private applySettings(settings: Settings): void {
    this.settings = settings;
    this.cameras.main.setZoom(CAMERA_ZOOM[settings.camera]);
    this.hud.setControlsVisible(settings.showControls);
  }

  /** Phaser swallows the arrows and space wherever they are pressed, so the menu needs them back. */
  private handKeyboardTo(owner: 'menu' | 'car'): void {
    const keyboard = this.input.keyboard!;
    keyboard.resetKeys();
    keyboard.enabled = owner === 'car';
    if (owner === 'car') keyboard.enableGlobalCapture();
    else keyboard.disableGlobalCapture();
    this.scene.setVisible(owner === 'car', HudScene.KEY);
  }

  private beginShift(): void {
    const { spawn, places } = this.level;
    this.car = createCar(tileCenterToWorld(spawn.tile), spawn.heading);
    this.shift = places && createShift(places);
  }

  private restart(): void {
    this.beginShift();
    this.pickup.show(this.car);
    this.jumpToCar();
  }

  /** Keeps the car in the middle of the part of the window that the menu leaves free. */
  private frameCar(): void {
    const { zoom } = this.cameras.main;
    this.cameras.main.setFollowOffset(this.menu.coveredWidth / 2 / zoom, 0);
  }

  private jumpToCar(): void {
    const { followOffset } = this.cameras.main;
    this.cameras.main.centerOn(this.pickup.x - followOffset.x, this.pickup.y - followOffset.y);
  }

  update(_time: number, deltaMs: number): void {
    // Slow frames are cut short for the car, so the shift clock must run at the same pace.
    const dt = Math.min(deltaMs / 1000, SIMULATION.maxFrameDt);
    if (!this.menu.freezesGame) this.drive(dt);
    if (this.shift) this.deliveryView?.update(this.shift, this.car, this.settings, dt);
    this.frameCar();
    this.pickup.show(this.car);
    this.view.update(this.cameras.main.worldView, carSilhouette(this.car, this.carSpec), dt);
    this.hud.showSpeed(this.car.speed);
  }

  private drive(dt: number): void {
    const input = this.shift?.phase === 'finished' ? HANDS_OFF : this.readInput();
    this.car = stepCar(this.car, this.carSpec, input, dt, this.level.map);
    this.updateShift(input, dt);
  }

  private updateShift(input: CarInput, dt: number): void {
    const { places } = this.level;
    if (!this.shift || !places || this.shift.phase === 'finished') return;
    if (input.accelerate || input.brakeOrReverse) this.shift = startShift(this.shift);
    this.shift = stepShift(this.shift, this.car, places, dt);
    if (this.shift.phase === 'finished') this.showResult(this.shift, places.deliveries.length);
  }

  private showResult(shift: ShiftState, total: number): void {
    const result = scoreShift(shift, total);
    const isRecord = isNewBest(result, this.best);
    if (isRecord) {
      this.best = result;
      saveBestResult(this.mapName, result);
    }
    this.menu.showResult({ result, isNewBest: isRecord }, this.best);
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
