import Phaser from 'phaser';
import { isAdShowing } from '../../ads/adBreaks';
import { usualPaint } from '../../core/car/paints';
import { createCar } from '../../core/car/carPhysics';
import { NO_DAMAGE } from '../../core/car/damage';
import { SIMULATION } from '../../core/car/simulation';
import { combineInputs, HANDS_OFF } from '../../core/car/input';
import type { CarInput, CarState } from '../../core/car/types';
import type { Vehicle, VehicleId } from '../../core/car/vehicles';
import {
  createCity,
  resetCity,
  stepCity,
  withTrafficAround,
  type City,
} from '../../core/city/city';
import {
  DRIVING_ZOOM,
  STILL_CAMERA,
  stepCameraMotion,
  zoomToFit,
} from '../../core/camera/cameraMotion';
import { isNewBest, type BestResult } from '../../core/delivery/bestResult';
import { scoreShift, type ShiftResult } from '../../core/delivery/score';
import { createShift, startShift, stepShift, type ShiftState } from '../../core/delivery/shift';
import { layoutHud } from '../../core/hud/hudLayout';
import { tileCenterToWorld, worldToScreen, type Vec2 } from '../../core/iso';
import type { Delivery } from '../../core/map/level';
import { carSilhouette } from '../../core/occlusion';
import { growRect, rectsOverlap } from '../../core/screenRect';
import {
  CLEAN_RECORD,
  OFFENCES,
  stepDrivingRecord,
  type DrivingRecord,
} from '../../core/roadRules/drivingRecord';
import type { Progress } from '../../core/sound/progress';
import type { WaitingDriver } from '../../core/sound/street';
import { type Settings } from '../../core/settings/settings';
import { isTuned, tunedGame, tunedVehicle, type Tuning } from '../../core/tuning/tuning';
import { GameMenu } from '../../ui/GameMenu';
import { TouchControls } from '../../ui/TouchControls';
import { TuningPanel } from '../../ui/TuningPanel';
import { preloadModel, preloadTraffic } from '../car/vehicleModels';
import { VehicleSprite } from '../car/VehicleSprite';
import { DeliveryView } from '../delivery/DeliveryView';
import { readKeys } from '../car/keyboard';
import { showLoadError } from '../hud/loadError';
import { SpeedHud } from '../hud/SpeedHud';
import {
  loadBestResult,
  loadSettings,
  loadTuning,
  loadVehicleId,
  saveBestResult,
  saveSettings,
  saveTuning,
  saveVehicleId,
} from '../playerData';
import { PropsView } from '../props/PropsView';
import { exposeTestHook } from '../testHook';
import { GameSounds, preloadSounds } from '../sound/GameSounds';
import { TrafficView } from '../traffic/TrafficView';
import { trackLoading } from '../trackLoading';
import { CityMapView } from '../world/CityMapView';
import { depthForWorld, GROUND_DEPTH } from '../world/depth';
import {
  createLevel,
  listMaps,
  preloadWorld,
  requestedMapName,
  type DrawnLevel,
} from '../world/worldAssets';
import { findLanPlugin, isInApp } from '../../lan/lanPlugin';
import { safeArea } from '../../ui/safeArea';
import { HudScene } from './HudScene';
import { DRIVING_SCENE, INTERNET, NEARBY, ONLINE_SCENE } from './sceneKeys';

const CAMERA_LERP = 0.12;
/** Far enough outside the window that a vehicle can appear or vanish unnoticed. */
const OUT_OF_SIGHT_MARGIN = 200;

export class DrivingScene extends Phaser.Scene {
  private mapName = requestedMapName();
  /** Where to go back to when a map chosen in the menu fails to load. */
  private workingMapName: string | undefined;
  private level!: DrawnLevel;
  private tuning = loadTuning();
  private gameTuning = tunedGame(this.tuning);
  private vehicle: Vehicle = tunedVehicle(loadVehicleId(), this.tuning);
  private car!: CarState;
  /** Undefined on a map without places, where there is nothing to deliver. */
  private shift: ShiftState | undefined;
  private drivingRecord: DrivingRecord = CLEAN_RECORD;
  private deliveryView: DeliveryView | undefined;
  private view!: CityMapView;
  private vehicleSprite!: VehicleSprite;
  private city!: City;
  private trafficView!: TrafficView;
  private propsView!: PropsView;
  /** Set by tests instead of the density from the tuning. */
  private trafficDensityOverride: number | undefined;
  private hud!: SpeedHud;
  private cameraMotion = STILL_CAMERA;
  private sounds!: GameSounds;
  /** Counts the shifts, so that putting the car back is not heard as a crash. */
  private round = 0;
  private menu!: GameMenu;
  private touchControls!: TouchControls;
  private tuningPanel!: TuningPanel;
  private isTuningPanelOpen = false;
  /** Driven at least partly with changed values, so it cannot set a record. */
  private isTestDrive = false;
  private settings = loadSettings();
  private best: BestResult | undefined;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;

  constructor() {
    super(DRIVING_SCENE);
  }

  preload(): void {
    trackLoading(this);
    // First, as only the catalogue in it tells how many images are still to come.
    preloadWorld(this, this.mapName);
    preloadModel(this, this.vehicle.id);
    preloadTraffic(this);
    preloadSounds(this);
  }

  create(): void {
    try {
      this.startLevel(createLevel(this, this.mapName));
      this.workingMapName = this.mapName;
    } catch (error) {
      console.error(error);
      if (this.workingMapName !== undefined) {
        this.openMap(this.workingMapName);
        return;
      }
      showLoadError(this, this.mapName, error);
      this.scene.pause();
    }
  }

  private startLevel(level: DrawnLevel): void {
    const { map, delivery } = level;
    const hudScene = this.scene.get<HudScene>(HudScene.KEY);
    hudScene.clear();
    this.level = level;
    this.best = loadBestResult(this.mapName, this.vehicle.id);
    this.city = createCity(level);
    this.beginShift();

    this.view = new CityMapView(this, map, level.groundSheet);
    this.vehicleSprite = new VehicleSprite(this);
    this.showCar();
    this.trafficView = new TrafficView(this);
    this.propsView = new PropsView(this, level.props);
    this.hud = new SpeedHud(hudScene);
    const keyboard = this.input.keyboard!;
    this.cursors = keyboard.createCursorKeys();
    keyboard.on(`${Phaser.Input.Keyboard.Events.KEY_DOWN}R`, () => this.restart());
    this.deliveryView = delivery && new DeliveryView(this, hudScene, map, delivery.places);

    const { x, y, width, height } = this.view.cameraBounds;
    this.cameras.main
      .setBounds(x, y, width, height)
      .startFollow(this.vehicleSprite, true, CAMERA_LERP, CAMERA_LERP);
    this.sounds = new GameSounds(this, this.settings.sound);
    this.touchControls = new TouchControls(this.settings.touchSteering);
    this.tuningPanel = this.createTuningPanel();
    this.menu = this.createMenu();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.menu.destroy();
      this.sounds.destroy();
      this.touchControls.destroy();
      this.tuningPanel.destroy();
    });
    this.applySettings(this.settings);
    this.frameCar();
    this.jumpToCar();
    this.cameras.main.preRender();

    exposeTestHook({
      getCar: () => this.car,
      placeCar: (tile, heading, speed = 0, damage = NO_DAMAGE) => {
        this.car = { ...createCar(tileCenterToWorld(tile), heading), speed, damage };
      },
      getTraffic: () => this.city.traffic.vehicles,
      getProps: () => this.city.props,
      setTrafficDensity: (density) => {
        this.trafficDensityOverride = density;
        this.fillRoads();
      },
      getTallObjectAlpha: ({ col, row }) =>
        this.view.tallObjects.find(({ tile }) => tile.col === col && tile.row === row)?.image.alpha,
      getShift: () => this.shift,
      getDrivingRecord: () => this.drivingRecord,
      getGuidance: () => this.deliveryView?.guidance,
      showOnlyGround: () => {
        hudScene.scene.setVisible(false);
        const aboveGround = this.children.list.filter((child) => !isGround(child));
        for (const camera of this.cameras.cameras) camera.ignore(aboveGround);
      },
      getZoom: () => this.cameras.main.zoom,
      places: delivery?.places,
      map,
    });
  }

  private createMenu(): GameMenu {
    return new GameMenu({
      delivery: this.level.delivery,
      maps: listMaps(this),
      mapId: this.mapName,
      vehicle: this.vehicle.id,
      settings: this.settings,
      best: this.best,
      onMapChange: (id) => this.openMap(id),
      onVehicleChange: (id) => this.changeVehicle(id),
      onSettingsChange: (settings) => {
        saveSettings(settings);
        this.applySettings(settings);
      },
      onRestart: () => this.restart(),
      // The app does not know the address of the game server yet.
      onPlayOnline: isInApp() ? undefined : () => this.scene.start(ONLINE_SCENE, INTERNET),
      onPlayNearby: findLanPlugin() && (() => this.scene.start(ONLINE_SCENE, NEARBY)),
      onOpenTuning: () => this.tuningPanel.open(),
      onToggle: (isOpen) => this.handControlsTo(isOpen ? 'menu' : 'car'),
    });
  }

  private createTuningPanel(): TuningPanel {
    return new TuningPanel({
      tuning: this.tuning,
      vehicle: this.vehicle.id,
      isOpen: this.isTuningPanelOpen,
      onChange: (tuning) => this.changeTuning(tuning),
      onToggle: (isOpen) => (this.isTuningPanelOpen = isOpen),
    });
  }

  private changeTuning(tuning: Tuning): void {
    this.tuning = tuning;
    this.gameTuning = tunedGame(tuning);
    this.vehicle = tunedVehicle(this.vehicle.id, tuning);
    saveTuning(tuning);
    this.isTestDrive ||= isTuned(tuning);
    // The load is fixed when a shift begins, so one that has not started yet begins anew.
    if (this.shift?.phase === 'ready') this.beginShift();
    else this.fillRoads();
  }

  private openMap(id: string): void {
    this.mapName = id;
    this.scene.restart();
  }

  /** Returns the player's record with the new car. */
  private changeVehicle(id: VehicleId): BestResult | undefined {
    this.vehicle = tunedVehicle(id, this.tuning);
    this.tuningPanel.showVehicle(id);
    saveVehicleId(id);
    preloadModel(this, id);
    this.load.start();
    this.best = loadBestResult(this.mapName, id);
    this.restart();
    return this.best;
  }

  private applySettings(settings: Settings): void {
    this.settings = settings;
    this.touchControls.setSteering(settings.touchSteering);
    this.sounds.setLevel(settings.sound);
    this.adaptHudToTouch();
  }

  /** Thumbs leave less of the window to the game, so only what the player needs stays there. */
  private adaptHudToTouch(): void {
    this.hud.setSpeedVisible(!this.touchControls.pads);
    this.hud.setControlsVisible(this.settings.showControls && !this.touchControls.pads);
  }

  /** Phaser swallows the arrows and space wherever they are pressed, so the menu needs them back. */
  private handControlsTo(owner: 'menu' | 'car'): void {
    const keyboard = this.input.keyboard!;
    keyboard.resetKeys();
    keyboard.enabled = owner === 'car';
    if (owner === 'car') keyboard.enableGlobalCapture();
    else keyboard.disableGlobalCapture();
    this.scene.setVisible(owner === 'car', HudScene.KEY);
    this.touchControls.setVisible(owner === 'car');
    this.adaptHudToTouch();
  }

  private applyZoom(): void {
    const { zoomFactor } = this.cameraMotion;
    const fittingZoom = zoomToFit(this.scale);
    const standingZoom = DRIVING_ZOOM / this.gameTuning.cameraHeight;
    this.cameras.main.setZoom(standingZoom * fittingZoom * zoomFactor);
  }

  private beginShift(): void {
    this.isTestDrive = isTuned(this.tuning);
    this.round++;
    this.cameraMotion = STILL_CAMERA;
    const { spawn, delivery } = this.level;
    this.car = createCar(tileCenterToWorld(spawn.tile), spawn.heading);
    this.shift =
      delivery && createShift(delivery.places, delivery.goals, this.vehicle.parcelCapacity);
    this.drivingRecord = CLEAN_RECORD;
    this.city = resetCity(this.city, this.level);
    this.fillRoads();
  }

  private fillRoads(): void {
    const density = this.trafficDensityOverride ?? this.gameTuning.trafficDensity;
    this.city = withTrafficAround(this.city, density, [this.car], Math.random);
  }

  private restart(): void {
    this.beginShift();
    this.showCar();
    this.jumpToCar();
  }

  private showCar(): void {
    const { id } = this.vehicle;
    this.vehicleSprite
      .show(id, this.car, usualPaint(id))
      .setDepth(depthForWorld(this.car.position));
  }

  /**
   * Keeps the car in the middle of the part of the window that the menus leave free, or
   * behind it when the car moves, to show more of what lies ahead.
   */
  private frameCar(): void {
    this.applyZoom();
    const { zoom } = this.cameras.main;
    const { lead } = this.cameraMotion;
    const uncoveredShift = (this.menu.coveredWidth - this.tuningPanel.coveredWidth) / 2 / zoom;
    this.cameras.main.setFollowOffset(uncoveredShift - lead.x, -lead.y);
  }

  private jumpToCar(): void {
    const { followOffset } = this.cameras.main;
    this.cameras.main.centerOn(
      this.vehicleSprite.x - followOffset.x,
      this.vehicleSprite.y - followOffset.y,
    );
  }

  update(_time: number, deltaMs: number): void {
    // Slow frames are cut short for the car, so the shift clock must run at the same pace.
    const dt = Math.min(deltaMs / 1000, SIMULATION.maxFrameDt);
    if (!this.menu.freezesGame) this.drive(dt);
    this.showDelivery(dt);
    this.frameCar();
    this.showCar();
    const { worldView } = this.cameras.main;
    const silhouette = carSilhouette(this.car, this.vehicle.spec);
    this.view.update(worldView, silhouette, dt);
    this.trafficView.update(this.city.traffic.vehicles, worldView, silhouette);
    this.propsView.update(this.city.props, worldView, silhouette, this.menu.freezesGame ? 0 : dt);
    this.hud.showSpeed(this.car.speed);
    this.playSounds(dt);
  }

  private playSounds(dt: number): void {
    const { round, car, vehicle, city } = this;
    this.sounds.update(
      {
        round,
        isRunning: !this.menu.freezesGame && !isAdShowing(),
        car,
        vehicle,
        input: this.driverInput(),
        isOnRoad: this.level.map.speedLimitAt(car.position) === undefined,
        carSeconds: dt,
        props: city.props,
        drivers: waitingDrivers(city),
        progress: this.shift && progressOf(this.shift, this.drivingRecord),
      },
      dt,
    );
  }

  private showDelivery(dt: number): void {
    const { delivery } = this.level;
    if (!this.shift || !delivery) return;
    const { points } = this.score(this.shift, delivery);
    const progress = { shift: this.shift, drivingRecord: this.drivingRecord, points };
    const { pads } = this.touchControls;
    const hud = {
      layout: layoutHud(this.scale, pads, safeArea()),
      hasTouchButtons: pads !== undefined,
    };
    this.deliveryView?.update(progress, this.car, this.settings, hud, dt);
  }

  private drive(dt: number): void {
    const input = this.driverInput();
    const hasCausedCrash = this.moveCity(input, dt);
    this.recordDriving(hasCausedCrash, dt);
    this.updateShift(input, dt);
    const { worldView } = this.cameras.main;
    this.cameraMotion = stepCameraMotion(
      this.cameraMotion,
      this.car,
      this.gameTuning,
      worldView,
      dt,
    );
  }

  /** Returns whether the player has driven into someone. */
  private moveCity(input: CarInput, dt: number): boolean {
    const { worldView } = this.cameras.main;
    const shownArea = growRect(worldView, OUT_OF_SIGHT_MARGIN);
    const isInSight = (point: Vec2) =>
      rectsOverlap(shownArea, { ...worldToScreen(point), width: 0, height: 0 });
    const driver = { car: this.car, spec: this.vehicle.spec, input };
    const step = stepCity(this.city, [driver], dt, Math.random, isInSight);
    this.city = step.city;
    this.car = step.cars[0]!;
    return step.haveCausedCrash[0]!;
  }

  private recordDriving(hasCausedCrash: boolean, dt: number): void {
    if (this.shift?.phase !== 'driving') return;
    const layout = { map: this.level.map, network: this.city.traffic.network };
    this.drivingRecord = stepDrivingRecord(
      this.drivingRecord,
      this.car,
      hasCausedCrash,
      layout,
      dt,
    );
  }

  private updateShift(input: CarInput, dt: number): void {
    const { delivery } = this.level;
    if (!this.shift || !delivery || this.shift.phase === 'finished') return;
    if (input.accelerate || input.brakeOrReverse) this.shift = startShift(this.shift);
    this.shift = stepShift(
      this.shift,
      this.car,
      delivery.places,
      dt,
      this.gameTuning.serviceSeconds,
    );
    if (this.shift.phase === 'finished') this.showResult(this.shift, delivery);
  }

  private score(shift: ShiftState, { places, goals }: Delivery): ShiftResult {
    return scoreShift(shift, this.drivingRecord, places.deliveries.length, goals);
  }

  private showResult(shift: ShiftState, delivery: Delivery): void {
    const result = this.score(shift, delivery);
    const isRecord = !this.isTestDrive && isNewBest(result, this.best);
    if (isRecord) {
      this.best = result;
      saveBestResult(this.mapName, this.vehicle.id, result);
    }
    this.menu.showResult({ result, isNewBest: isRecord, goals: delivery.goals }, this.best);
  }

  /** The car rolls to a stop by itself once the shift is over. */
  private driverInput(): CarInput {
    if (this.shift?.phase === 'finished') return HANDS_OFF;
    return combineInputs(readKeys(this.cursors), this.touchControls.readInput(this.car));
  }
}

function isGround(child: Phaser.GameObjects.GameObject): boolean {
  return 'depth' in child && child.depth === GROUND_DEPTH;
}

function waitingDrivers({ traffic }: City): WaitingDriver[] {
  return traffic.vehicles.flatMap(({ id, car: { position }, mode }) =>
    mode.type === 'driving' ? [{ id, position, blockedSeconds: mode.blockedSeconds }] : [],
  );
}

function progressOf(shift: ShiftState, { offences }: DrivingRecord): Progress {
  const { phase, parcelsOnBoard, deliveredIds, secondsLeft } = shift;
  const ending = secondsLeft > 0 ? 'complete' : 'over';
  return {
    ending: phase === 'finished' ? ending : undefined,
    parcelsOnBoard,
    deliveredCount: deliveredIds.length,
    offenceCount: OFFENCES.reduce((count, offence) => count + offences[offence], 0),
    secondsLeft,
  };
}
