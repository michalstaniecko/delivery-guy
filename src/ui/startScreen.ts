import type { VehicleId } from '../core/car/vehicles';
import type { BestResult } from '../core/delivery/bestResult';
import { formatClock } from '../core/delivery/clock';
import type { Delivery } from '../core/map/level';
import type { MapEntry } from '../core/map/mapCatalogue';
import { mapChoice, vehicleChoice } from './choices';
import { actionList, button, el, field, stars } from './dom';
import type { MenuActions } from './homeScreens';
import { logoImage } from './logo';
import { parcels } from './plural';

export interface StartChoices {
  /** Undefined on a map without places, where the player just drives. */
  delivery: Delivery | undefined;
  maps: readonly MapEntry[];
  mapId: string;
  vehicle: VehicleId;
  best: BestResult | undefined;
  hasFullVersion: boolean;
  chooseMap(id: string): void;
  chooseVehicle(id: VehicleId): void;
}

export function startScreen(actions: MenuActions, choices: StartChoices): HTMLElement[] {
  const { delivery, best } = choices;
  const pitch = delivery
    ? 'Rozwieź paczki pod wszystkie adresy i zdąż przed końcem zmiany.'
    : 'Na tej mapie nie ma paczek ani zegara. Pojeździj po miasteczku, jak długo chcesz.';
  return [
    el('h1', { class: 'logo', 'aria-label': 'Rattletown' }, logoImage()),
    el('p', { class: 'pitch' }, pitch),
    ...(choices.maps.length > 0 ? [mapChoice(choices.maps, choices.mapId, choices.chooseMap)] : []),
    vehicleChoice(choices.vehicle, choices.chooseVehicle),
    ...(delivery ? [shipmentLabel(delivery, best)] : []),
    actionList(
      button(delivery ? 'Zacznij zmianę' : 'Jedź', actions.play, 'primary'),
      ...(actions.playOnline ? [button('Graj online', actions.playOnline)] : []),
      ...(actions.playNearby ? [button('Graj przez hotspot', actions.playNearby)] : []),
      ...(actions.openFullVersion && !choices.hasFullVersion
        ? [button('Pełna wersja', actions.openFullVersion)]
        : []),
      button('Jak grać', actions.openHelp),
      button('Opcje', actions.openOptions),
    ),
  ];
}

function shipmentLabel({ places, goals }: Delivery, best: BestResult | undefined): HTMLElement {
  return el(
    'dl',
    { class: 'label label--row' },
    field('Do rozwiezienia', parcels(places.deliveries.length)),
    field('Czas zmiany', formatClock(goals.durationSeconds)),
    field('Rekord tym autem', ...(best ? [`${best.points} `, stars(best.stars)] : ['brak'])),
  );
}
