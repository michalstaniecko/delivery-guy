import type { MissionPlace } from '../core/campaign/campaign';
import type { VehicleId } from '../core/car/vehicles';
import type { BestResult } from '../core/delivery/bestResult';
import { formatClock } from '../core/delivery/clock';
import type { Delivery } from '../core/map/level';
import { texts } from '../i18n/current';
import { missionTexts } from '../i18n/world';
import { vehicleChoice } from './choices';
import { button, el, field, stars } from './dom';
import { nameMission } from './missionName';

export interface Briefing {
  /** Undefined on a map without places, where the player just drives. */
  delivery: Delivery | undefined;
  /** Undefined on a map played outside the campaign. */
  mission: MissionPlace | undefined;
  vehicle: VehicleId;
  best: BestResult | undefined;
  chooseVehicle(id: VehicleId): void;
  drive(): void;
  goBack(): void;
}

/** What the mission asks for, next to the cars, so that the player can choose one that suits it. */
export function briefingScreen(briefing: Briefing): HTMLElement[] {
  const { delivery, mission, best } = briefing;
  const { common, start } = texts();
  return [
    el(
      'div',
      { class: 'briefing' },
      mission ? missionBriefing(mission) : mapBriefing(delivery),
      ...(delivery ? [shipmentLabel(delivery, best, mission !== undefined)] : []),
    ),
    vehicleChoice(briefing.vehicle, briefing.chooseVehicle),
    el(
      'div',
      { class: 'actions' },
      button(delivery ? start.startShift : start.drive, briefing.drive, 'primary'),
      button(common.back, briefing.goBack),
    ),
  ];
}

function mapBriefing(delivery: Delivery | undefined): HTMLElement {
  const { help, start } = texts();
  return el(
    'section',
    { class: 'briefing__task' },
    el('h2', {}, delivery ? help.yourShift : start.drive),
    el('p', {}, delivery ? start.pitch : start.freeDrivePitch),
  );
}

function missionBriefing(place: MissionPlace): HTMLElement {
  const { mission } = place;
  const { collisions, start } = texts();
  const { name, brief } = missionTexts(mission);
  return el(
    'section',
    { class: 'briefing__task', 'aria-label': start.yourMission },
    el('p', { class: 'briefing__place' }, nameMission(place)),
    el('h2', {}, name),
    el('p', { class: 'briefing__text' }, brief),
    ...(mission.maxCollisions === undefined
      ? []
      : [el('p', { class: 'briefing__rule' }, start.fragile(collisions(mission.maxCollisions)))]),
  );
}

function shipmentLabel(
  { places, goals }: Delivery,
  best: BestResult | undefined,
  isMission: boolean,
): HTMLElement {
  const { parcels, common, start } = texts();
  return el(
    'dl',
    { class: 'label label--row' },
    field(start.toDeliver, parcels(places.deliveries.length)),
    field(start.shiftTime, formatClock(goals.durationSeconds)),
    field(
      isMission ? common.best : start.bestWithCar,
      ...(best ? [`${best.points} `, stars(best.stars)] : [start.noBest]),
    ),
  );
}
