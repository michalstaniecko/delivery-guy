import type Phaser from 'phaser';
import type { CarState } from '../../core/car/types';
import type { Places } from '../../core/delivery/places';
import { currentTargets, type ShiftState } from '../../core/delivery/shift';
import type { Waypoint } from '../../core/delivery/waypoints';
import type { HudLayout } from '../../core/hud/hudLayout';
import type { Settings } from '../../core/settings/settings';
import type { DrivingRecord } from '../../core/roadRules/drivingRecord';
import { ConductHud } from './ConductHud';
import { PlaceMarker, type MarkerStatus } from './PlaceMarker';
import { ServiceBar } from './ServiceBar';
import { ShiftHud } from './ShiftHud';
import { TargetPointers } from './TargetPointers';

export interface ShiftProgress {
  shift: ShiftState;
  drivingRecord: DrivingRecord;
  /** Earned so far. */
  points: number;
}

export interface HudConditions {
  layout: HudLayout;
  hasTouchButtons: boolean;
}

/** Everything the player sees of a delivery shift; draws a `ShiftState` and holds no rules. */
export class DeliveryView {
  private readonly markers: readonly PlaceMarker[];
  private readonly pointers: TargetPointers;
  private readonly serviceBar: ServiceBar;
  private readonly hud: ShiftHud;
  private readonly conductHud: ConductHud;

  constructor(
    scene: Phaser.Scene,
    hudScene: Phaser.Scene,
    private readonly places: Places,
  ) {
    const all = [places.depot, ...places.deliveries];
    this.markers = all.map((place) => new PlaceMarker(scene, place));
    this.pointers = new TargetPointers(hudScene, scene.cameras.main, places);
    this.serviceBar = new ServiceBar(scene);
    this.hud = new ShiftHud(hudScene);
    this.conductHud = new ConductHud(hudScene);
  }

  get waypoints(): readonly Waypoint[] {
    return this.pointers.waypoints;
  }

  update(
    { shift, drivingRecord, points }: ShiftProgress,
    car: CarState,
    settings: Settings,
    { layout, hasTouchButtons }: HudConditions,
    dt: number,
  ): void {
    const targets = currentTargets(shift, this.places);
    for (const marker of this.markers) marker.show(this.statusOf(marker.place.id, shift, targets));
    this.pointers.show(targets, car, settings, layout, dt);
    this.serviceBar.show(shift.service, car);
    this.hud.show(shift, points, this.places, layout.objective, hasTouchButtons);
    this.conductHud.show(drivingRecord, layout.warningTop);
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
