import { parseVehicleId, type VehicleId } from '../core/car/vehicles';
import { parseBestResult, type BestResult } from '../core/delivery/bestResult';
import { parseSettings, type Settings } from '../core/settings/settings';

const SETTINGS_KEY = 'delivery-guy:settings';
const VEHICLE_KEY = 'delivery-guy:vehicle';
const bestResultKey = (mapName: string, vehicle: VehicleId) =>
  `delivery-guy:best:${mapName}:${vehicle}`;
/** Where records were kept when the pickup was the only car. */
const pickupOnlyResultKey = (mapName: string) => `delivery-guy:best:${mapName}`;

export const loadSettings = (): Settings => parseSettings(load(SETTINGS_KEY));
export const saveSettings = (settings: Settings): void => save(SETTINGS_KEY, settings);

export const loadVehicleId = (): VehicleId => parseVehicleId(load(VEHICLE_KEY));
export const saveVehicleId = (id: VehicleId): void => save(VEHICLE_KEY, id);

export function loadBestResult(mapName: string, vehicle: VehicleId): BestResult | undefined {
  const best = parseBestResult(load(bestResultKey(mapName, vehicle)));
  if (best || vehicle !== 'pickup') return best;
  return parseBestResult(load(pickupOnlyResultKey(mapName)));
}

export const saveBestResult = (
  mapName: string,
  vehicle: VehicleId,
  { points, stars }: BestResult,
): void => save(bestResultKey(mapName, vehicle), { points, stars });

/** Storage throws where the browser blocks it, e.g. in a sandboxed frame; the game plays on. */
function load(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return undefined;
  }
}

function save(key: string, value: object | string): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    console.warn(`'${key}' could not be saved in this browser`);
  }
}
