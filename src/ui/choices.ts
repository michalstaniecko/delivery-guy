import { speedToKmh } from '../core/car/carPhysics';
import { VEHICLE_IDS, VEHICLES, type VehicleId } from '../core/car/vehicles';
import type { MapEntry } from '../core/map/mapCatalogue';
import { texts } from '../i18n/current';
import { el } from './dom';

/** A few short options side by side, of which one is chosen. */
export function segmentChoice<Option extends string>(
  title: string,
  options: readonly { value: Option; label: string }[],
  chosen: Option,
  onChoose: (option: Option) => void,
): HTMLElement {
  const segments = options.map(({ value, label }) =>
    el(
      'label',
      {},
      radio(title, value, value === chosen, () => onChoose(value)),
      el('span', {}, label),
    ),
  );
  return el(
    'fieldset',
    { class: 'option' },
    el('legend', {}, title),
    el('div', { class: 'segments' }, ...segments),
  );
}

export function mapChoice(
  maps: readonly MapEntry[],
  mapId: string,
  onChoose: (id: string) => void,
): HTMLElement {
  const { map, mapSizes } = texts().entry;
  const options = maps.map(({ id, name, size }) => ({
    value: id,
    label: `${name} (${mapSizes[size]})`,
  }));
  return segmentChoice(map, options, mapId, onChoose);
}

export function vehicleChoice(vehicle: VehicleId, onChoose: (id: VehicleId) => void): HTMLElement {
  const { parcels, vehicles, common } = texts();
  const cards = VEHICLE_IDS.map((id) => {
    const { spec, parcelCapacity } = VEHICLES[id];
    return el(
      'label',
      { class: 'vehicle' },
      radio(common.car, id, id === vehicle, () => onChoose(id)),
      el(
        'span',
        { class: 'vehicle__card' },
        el('img', { src: `assets/vehicles/${id}-card.webp`, alt: '', width: '128', height: '104' }),
        el('b', {}, vehicles[id].name),
        el('span', {}, `${Math.round(speedToKmh(spec.maxForwardSpeed))} km/h`),
        el('span', {}, parcels(parcelCapacity)),
      ),
    );
  });
  return el(
    'fieldset',
    { class: 'option' },
    el('legend', {}, common.car),
    el('div', { class: 'vehicles' }, ...cards),
    el('p', { class: 'vehicles__character' }, vehicles[vehicle].character),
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
