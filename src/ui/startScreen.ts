import type { MissionPlace } from '../core/campaign/campaign';
import type { VehicleId } from '../core/car/vehicles';
import type { BestResult } from '../core/delivery/bestResult';
import { formatClock } from '../core/delivery/clock';
import type { Delivery } from '../core/map/level';
import { texts } from '../i18n/current';
import { cityTexts, missionTexts } from '../i18n/world';
import { vehicleChoice } from './choices';
import { actionList, button, el, field, stars } from './dom';
import type { MenuActions } from './homeScreens';
import { logoImage } from './logo';

export interface StartChoices {
  /** Undefined on a map without places, where the player just drives. */
  delivery: Delivery | undefined;
  /** Undefined on a map played outside the campaign. */
  mission: MissionPlace | undefined;
  vehicle: VehicleId;
  best: BestResult | undefined;
  hasFullVersion: boolean;
  chooseVehicle(id: VehicleId): void;
}

export function startScreen(actions: MenuActions, choices: StartChoices): HTMLElement[] {
  const { delivery, mission, best } = choices;
  const { common, start } = texts();
  return [
    el('h1', { class: 'logo', 'aria-label': 'Rattletown' }, logoImage()),
    mission ? briefing(mission) : el('p', { class: 'pitch' }, pitchOf(delivery)),
    vehicleChoice(choices.vehicle, choices.chooseVehicle),
    ...(delivery ? [shipmentLabel(delivery, best, mission !== undefined)] : []),
    actionList(
      button(delivery ? start.startShift : start.drive, actions.play, 'primary'),
      button(common.missions, actions.openMissions),
      button(common.playOnline, actions.playOnline),
      ...(actions.playNearby ? [button(common.playNearby, actions.playNearby)] : []),
      el(
        'div',
        { class: 'actions__more' },
        ...(actions.openFullVersion && !choices.hasFullVersion
          ? [button(common.fullVersion, actions.openFullVersion)]
          : []),
        button(common.howToPlay, actions.openHelp),
        button(common.options, actions.openOptions),
      ),
    ),
  ];
}

function pitchOf(delivery: Delivery | undefined): string {
  const { pitch, freeDrivePitch } = texts().start;
  return delivery ? pitch : freeDrivePitch;
}

function briefing({ city, mission }: MissionPlace): HTMLElement {
  const { collisions, start } = texts();
  const { name, brief } = missionTexts(mission);
  const regular = city.missions.filter(({ bonus }) => !bonus);
  const step = mission.bonus
    ? start.bonusMission
    : start.missionOf(regular.indexOf(mission) + 1, regular.length);
  return el(
    'section',
    { class: 'briefing', 'aria-label': start.yourMission },
    el('p', { class: 'briefing__place' }, `${cityTexts(city).name}, ${step}`),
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
