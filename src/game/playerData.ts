import { parseProgress, type CampaignProgress } from '../core/campaign/progress';
import { parseVehicleId, type VehicleId } from '../core/car/vehicles';
import { parseBestResult, type BestResult } from '../core/delivery/bestResult';
import { parseSettings, type Settings } from '../core/settings/settings';
import { parseTuning, type Tuning } from '../core/tuning/tuning';
import { languageFor, type Language } from '../i18n/languages';
import { MAX_NAME_LENGTH } from '../net/protocol';

/** Keys keep the game's first name, as a new one would lose what players have already saved. */
const SETTINGS_KEY = 'delivery-guy:settings';
const VEHICLE_KEY = 'delivery-guy:vehicle';
const CAMPAIGN_KEY = 'delivery-guy:campaign';
const PLAYER_NAME_KEY = 'delivery-guy:player-name';
const TUNING_KEY = 'delivery-guy:tuning';
/** Also read by `index.html`, which speaks before the game's code arrives. */
const LANGUAGE_KEY = 'delivery-guy:language';
const FULL_VERSION_KEY = 'delivery-guy:full-version';
const bestResultKey = (mapName: string, vehicle: VehicleId) =>
  `delivery-guy:best:${mapName}:${vehicle}`;
/** Where records were kept when the pickup was the only car. */
const pickupOnlyResultKey = (mapName: string) => `delivery-guy:best:${mapName}`;

export const loadSettings = (): Settings => parseSettings(load(SETTINGS_KEY));
export const saveSettings = (settings: Settings): void => save(SETTINGS_KEY, settings);

export const loadLanguage = (): Language => languageFor(load(LANGUAGE_KEY), navigator.languages);
export const saveLanguage = (language: Language): void => save(LANGUAGE_KEY, language);

export const loadVehicleId = (): VehicleId => parseVehicleId(load(VEHICLE_KEY));
export const saveVehicleId = (id: VehicleId): void => save(VEHICLE_KEY, id);

export const loadCampaignProgress = (): CampaignProgress => parseProgress(load(CAMPAIGN_KEY));
export const saveCampaignProgress = (progress: CampaignProgress): void =>
  save(CAMPAIGN_KEY, progress);

export function loadPlayerName(): string {
  const saved = load(PLAYER_NAME_KEY);
  return typeof saved === 'string' ? saved.slice(0, MAX_NAME_LENGTH) : '';
}
export const savePlayerName = (name: string): void => save(PLAYER_NAME_KEY, name);

export const loadTuning = (): Tuning => parseTuning(load(TUNING_KEY));
export const saveTuning = (tuning: Tuning): void => save(TUNING_KEY, tuning);

export const loadHasFullVersion = (): boolean => load(FULL_VERSION_KEY) === true;
export const saveHasFullVersion = (isOwned: boolean): void => save(FULL_VERSION_KEY, isOwned);

/** Kept here too, as the browser may refuse to store them. */
const recordsThisSession = new Map<string, BestResult>();

export function loadBestResult(mapName: string, vehicle: VehicleId): BestResult | undefined {
  const key = bestResultKey(mapName, vehicle);
  const best = recordsThisSession.get(key) ?? parseBestResult(load(key));
  if (best || vehicle !== 'pickup') return best;
  return parseBestResult(load(pickupOnlyResultKey(mapName)));
}

export function saveBestResult(
  mapName: string,
  vehicle: VehicleId,
  { points, stars }: BestResult,
): void {
  const key = bestResultKey(mapName, vehicle);
  recordsThisSession.set(key, { points, stars });
  save(key, { points, stars });
}

/** Storage throws where the browser blocks it, e.g. in a sandboxed frame; the game plays on. */
function load(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return undefined;
  }
}

function save(key: string, value: object | string | boolean): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    console.warn(`'${key}' could not be saved in this browser`);
  }
}
