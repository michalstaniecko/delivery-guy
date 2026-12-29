import type Phaser from 'phaser';
import type { CarState } from '../../core/car/types';
import type { Places } from '../../core/delivery/places';
import { currentTargets, type ShiftGoals, type ShiftState } from '../../core/delivery/shift';
import type { HudLayout } from '../../core/hud/hudLayout';
import type { CityMap } from '../../core/map/cityMap';
import type { Settings } from '../../core/settings/settings';
import type { DrivingRecord } from '../../core/roadRules/drivingRecord';
import { ConductHud } from './ConductHud';
import { PlaceMarker, type MarkerStatus } from './PlaceMarker';
import { ServiceBar } from './ServiceBar';
import { ShiftHud } from './ShiftHud';
import { TargetGuide, type Guidance } from './TargetGuide';

export interface ShiftProgress {
  shift: ShiftState;
  drivingRecord: DrivingRecord;
  /** Earned so far. */
  points: number;
  goals: ShiftGoals;
}

export interface HudConditions {
  layout: HudLayout;
  hasTouchButtons: boolean;
}

/** Everything the player sees of a delivery shift; draws a `ShiftState` and holds no rules. */
export class DeliveryView {
  private readonly markers: readonly PlaceMarker[];
  private readonly guide: TargetGuide;
  private readonly serviceBar: ServiceBar;
  private readonly hud: ShiftHud;
  private readonly conductHud: ConductHud;

  constructor(
    scene: Phaser.Scene,
    hudScene: Phaser.Scene,
    map: CityMap,
    private readonly places: Places,
  ) {
    const all = [places.depot, ...places.deliveries];
    this.markers = all.map((place) => new PlaceMarker(scene, place));
    this.guide = new TargetGuide(hudScene, scene.cameras.main, map, places, {
      // Any parcel fits any address, so the names would only take up room.
      hasNames: false,
    });
    this.serviceBar = new ServiceBar(scene);
    this.hud = new ShiftHud(hudScene);
    this.conductHud = new ConductHud(hudScene);
  }

  get guidance(): Guidance {
    return this.guide.guidance;
  }

  update(
    { shift, drivingRecord, points, goals }: ShiftProgress,
    car: CarState,
    settings: Settings,
    { layout, hasTouchButtons }: HudConditions,
    dt: number,
  ): void {
    const targets = currentTargets(shift, this.places);
    for (const marker of this.markers) marker.show(this.statusOf(marker.place.id, shift, targets));
    this.guide.show(targets, car, settings, layout, dt);
    this.serviceBar.show(shift.service, car);
    const collisions = { count: drivingRecord.offences.collision, limit: goals.maxCollisions };
    this.hud.show(shift, points, collisions, this.places, layout, hasTouchButtons, dt);
    this.conductHud.show(drivingRecord, layout.warningTop, hasTouchButtons);
  }

  private statusOf(
    id: string,
    shift: ShiftState,
    targets: readonly { id: string }[],
  ): MarkerStatus {
    if (shift.deliveredIds.includes(id)) return 'served';
    if (!targets.some((target) => target.id === id)) return 'idle';
    return id === this.places.depot.id ? 'depot' : 'address';
  }
}
