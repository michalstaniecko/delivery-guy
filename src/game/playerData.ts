import { parseBestResult, type BestResult } from '../core/delivery/bestResult';
import { parseSettings, type Settings } from '../core/settings/settings';

const SETTINGS_KEY = 'delivery-guy:settings';
const bestResultKey = (mapName: string) => `delivery-guy:best:${mapName}`;

export const loadSettings = (): Settings => parseSettings(load(SETTINGS_KEY));
export const saveSettings = (settings: Settings): void => save(SETTINGS_KEY, settings);

export const loadBestResult = (mapName: string): BestResult | undefined =>
  parseBestResult(load(bestResultKey(mapName)));
export const saveBestResult = (mapName: string, { points, stars }: BestResult): void =>
  save(bestResultKey(mapName), { points, stars });

/** Storage throws where the browser blocks it, e.g. in a sandboxed frame; the game plays on. */
function load(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return undefined;
  }
}

function save(key: string, value: object): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    console.warn(`'${key}' could not be saved in this browser`);
  }
}
