import type { MissionPlace } from '../core/campaign/campaign';
import type { VehicleId } from '../core/car/vehicles';
import type { BestResult } from '../core/delivery/bestResult';
import { formatClock } from '../core/delivery/clock';
import type { Delivery } from '../core/map/level';
import { vehicleChoice } from './choices';
import { actionList, button, el, field, stars } from './dom';
import type { MenuActions } from './homeScreens';
import { logoImage } from './logo';
import { collisions, parcels } from './plural';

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
  return [
    el('h1', { class: 'logo', 'aria-label': 'Rattletown' }, logoImage()),
    mission ? briefing(mission) : el('p', { class: 'pitch' }, pitchOf(delivery)),
    vehicleChoice(choices.vehicle, choices.chooseVehicle),
    ...(delivery ? [shipmentLabel(delivery, best, mission !== undefined)] : []),
    actionList(
      button(delivery ? 'Zacznij zmianę' : 'Jedź', actions.play, 'primary'),
      button('Misje', actions.openMissions),
      button('Graj online', actions.playOnline),
      ...(actions.playNearby ? [button('Graj przez hotspot', actions.playNearby)] : []),
      el(
        'div',
        { class: 'actions__more' },
        ...(actions.openFullVersion && !choices.hasFullVersion
          ? [button('Pełna wersja', actions.openFullVersion)]
          : []),
        button('Jak grać', actions.openHelp),
        button('Opcje', actions.openOptions),
      ),
    ),
  ];
}

function pitchOf(delivery: Delivery | undefined): string {
  return delivery
    ? 'Rozwieź paczki pod wszystkie adresy i zdąż przed końcem zmiany.'
    : 'Na tej mapie nie ma paczek ani zegara. Pojeździj po miasteczku, jak długo chcesz.';
}

function briefing({ city, mission }: MissionPlace): HTMLElement {
  const regular = city.missions.filter(({ bonus }) => !bonus);
  const step = mission.bonus
    ? 'misja dodatkowa'
    : `misja ${regular.indexOf(mission) + 1} z ${regular.length}`;
  return el(
    'section',
    { class: 'briefing', 'aria-label': 'Twoja misja' },
    el('p', { class: 'briefing__place' }, `${city.name}, ${step}`),
    el('h2', {}, mission.name),
    el('p', { class: 'briefing__text' }, mission.brief),
    ...(mission.maxCollisions === undefined
      ? []
      : [
          el(
            'p',
            { class: 'briefing__rule' },
            `Kruche paczki: znoszą najwyżej ${collisions(mission.maxCollisions)}.`,
          ),
        ]),
  );
}

function shipmentLabel(
  { places, goals }: Delivery,
  best: BestResult | undefined,
  isMission: boolean,
): HTMLElement {
  return el(
    'dl',
    { class: 'label label--row' },
    field('Do rozwiezienia', parcels(places.deliveries.length)),
    field('Czas zmiany', formatClock(goals.durationSeconds)),
    field(
      isMission ? 'Rekord' : 'Rekord tym autem',
      ...(best ? [`${best.points} `, stars(best.stars)] : ['brak']),
    ),
  );
}
