import type Phaser from 'phaser';
import type { CarState } from '../../core/car/types';
import type { Places } from '../../core/delivery/places';
import { scoreShift } from '../../core/delivery/score';
import { currentTargets, type ShiftState } from '../../core/delivery/shift';
import { PlaceMarker, type MarkerStatus } from './PlaceMarker';
import { ServiceBar } from './ServiceBar';
import { ShiftHud } from './ShiftHud';
import { ShiftPanels } from './ShiftPanels';
import { TargetPointers } from './TargetPointers';

/** Everything the player sees of a delivery shift; draws a `ShiftState` and holds no rules. */
export class DeliveryView {
  private readonly markers: readonly PlaceMarker[];
  private readonly pointers: TargetPointers;
  private readonly serviceBar: ServiceBar;
  private readonly hud: ShiftHud;
  private readonly panels: ShiftPanels;

  constructor(
    scene: Phaser.Scene,
    private readonly places: Places,
    onRestart: () => void,
  ) {
    const all = [places.depot, ...places.deliveries];
    this.markers = all.map((place) => new PlaceMarker(scene, place));
    this.pointers = new TargetPointers(scene, places);
    this.serviceBar = new ServiceBar(scene);
    this.hud = new ShiftHud(scene);
    this.panels = new ShiftPanels(scene, onRestart);
  }

  update(shift: ShiftState, car: CarState): void {
    const targets = shift.phase === 'finished' ? [] : currentTargets(shift, this.places);
    for (const marker of this.markers) marker.show(this.statusOf(marker.place.id, shift, targets));
    this.pointers.show(targets);
    this.serviceBar.show(shift.service, car);
    this.hud.show(shift, this.places);
    this.panels.show(shift.phase, scoreShift(shift, this.places.deliveries.length));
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
