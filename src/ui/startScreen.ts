import { speedToKmh } from '../core/car/carPhysics';
import { VEHICLE_IDS, VEHICLES, type VehicleId } from '../core/car/vehicles';
import type { BestResult } from '../core/delivery/bestResult';
import { formatClock } from '../core/delivery/clock';
import type { Delivery } from '../core/map/level';
import type { MapEntry } from '../core/map/mapCatalogue';
import { actionList, button, el, field, stars } from './dom';
import type { MenuActions } from './homeScreens';
import { parcels } from './plural';
import { VEHICLE_LABELS } from './vehicleLabels';

export interface StartChoices {
  /** Undefined on a map without places, where the player just drives. */
  delivery: Delivery | undefined;
  maps: readonly MapEntry[];
  mapId: string;
  vehicle: VehicleId;
  best: BestResult | undefined;
  chooseMap(id: string): void;
  chooseVehicle(id: VehicleId): void;
}

export function startScreen(actions: MenuActions, choices: StartChoices): HTMLElement[] {
  const { delivery, best } = choices;
  const pitch = delivery
    ? 'Rozwieź paczki pod wszystkie adresy i zdąż przed końcem zmiany.'
    : 'Na tej mapie nie ma paczek ani zegara. Pojeździj po miasteczku, jak długo chcesz.';
  return [
    el('h1', { class: 'logo' }, 'Delivery ', el('span', { class: 'logo__tape' }, 'Guy')),
    el('p', { class: 'pitch' }, pitch),
    ...(choices.maps.length > 0 ? [mapChoice(choices)] : []),
    vehicleChoice(choices),
    ...(delivery ? [shipmentLabel(delivery, best)] : []),
    actionList(
      button(delivery ? 'Zacznij zmianę' : 'Jedź', actions.play, 'primary'),
      button('Jak grać', actions.openHelp),
      button('Opcje', actions.openOptions),
    ),
  ];
}

function mapChoice({ maps, mapId, chooseMap }: StartChoices): HTMLElement {
  const options = maps.map(({ id, name, size }) =>
    el(
      'label',
      {},
      radio('Mapa', id, id === mapId, () => chooseMap(id)),
      el('span', {}, `${name} (${size})`),
    ),
  );
  return el(
    'fieldset',
    { class: 'option' },
    el('legend', {}, 'Mapa'),
    el('div', { class: 'segments' }, ...options),
  );
}

function vehicleChoice({ vehicle, chooseVehicle }: StartChoices): HTMLElement {
  const cards = VEHICLE_IDS.map((id) => {
    const { spec, parcelCapacity } = VEHICLES[id];
    return el(
      'label',
      { class: 'vehicle' },
      radio('Auto', id, id === vehicle, () => chooseVehicle(id)),
      el(
        'span',
        { class: 'vehicle__card' },
        el('img', { src: `assets/vehicles/${id}-card.webp`, alt: '', width: '128', height: '88' }),
        el('b', {}, VEHICLE_LABELS[id].name),
        el('span', {}, `${Math.round(speedToKmh(spec.maxForwardSpeed))} km/h`),
        el('span', {}, parcels(parcelCapacity)),
      ),
    );
  });
  return el(
    'fieldset',
    { class: 'option' },
    el('legend', {}, 'Auto'),
    el('div', { class: 'vehicles' }, ...cards),
    el('p', { class: 'vehicles__character' }, VEHICLE_LABELS[vehicle].character),
  );
}

function radio(
  group: string,
  value: string,
  isChosen: boolean,
  onChoose: () => void,
): HTMLInputElement {
  const input = el('input', { type: 'radio', name: group, value });
  input.checked = isChosen;
  input.addEventListener('change', onChoose);
  return input;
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
