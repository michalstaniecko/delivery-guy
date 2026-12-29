import {
  FULL_VERSION_ID,
  includesFullVersion,
  readPurchaseFailure,
  type PurchaseFailure,
} from '../core/store/purchases';
import { loadHasFullVersion, saveHasFullVersion } from '../game/playerData';
import { findStorePlugin, type StorePlugin } from './storePlugin';

export type PurchaseOutcome = 'bought' | Exclude<PurchaseFailure, 'alreadyOwned'>;
export type RestoreOutcome = 'restored' | 'nothingToRestore' | 'failed';

export interface FullVersionStore {
  getPrice(): Promise<string>;
  buy(): Promise<PurchaseOutcome>;
  restore(): Promise<RestoreOutcome>;
}

/** Remembered from the last answer of the store, so the player keeps it without the internet. */
let isOwned: boolean | undefined;
const listeners = new Set<() => void>();

export function hasFullVersion(): boolean {
  isOwned ??= findStorePlugin() !== undefined && loadHasFullVersion();
  return isOwned;
}

/** Returns a function that stops listening. */
export function onFullVersionChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setOwned(owned: boolean): void {
  if (owned === hasFullVersion()) return;
  isOwned = owned;
  saveHasFullVersion(owned);
  for (const listener of listeners) listener();
}

/** Undefined where nothing can be bought, i.e. in a browser. */
export function findFullVersionStore(): FullVersionStore | undefined {
  const plugin = findStorePlugin();
  return (
    plugin && {
      getPrice: () => plugin.getPrice(FULL_VERSION_ID),
      buy: () => buy(plugin),
      restore: () => restore(plugin),
    }
  );
}

/** Learns about purchases made on another device, returned, or finished outside the game. */
export async function followPurchases(): Promise<void> {
  const plugin = findStorePlugin();
  if (!plugin) return;
  plugin.onPurchase((purchase) => {
    if (includesFullVersion([purchase])) setOwned(true);
  });
  try {
    await askWhatIsOwned(plugin);
  } catch (error) {
    console.warn('The store did not answer, so the last known purchases count', error);
  }
}

async function askWhatIsOwned(plugin: StorePlugin): Promise<boolean> {
  const owned = includesFullVersion(await plugin.getPurchases());
  setOwned(owned);
  return owned;
}

async function buy(plugin: StorePlugin): Promise<PurchaseOutcome> {
  try {
    const purchase = await plugin.purchase(FULL_VERSION_ID);
    if (!includesFullVersion([purchase])) return 'pending';
    setOwned(true);
    return 'bought';
  } catch (error) {
    const failure = readPurchaseFailure(error);
    if (failure !== 'alreadyOwned') return failure;
    return (await restore(plugin)) === 'restored' ? 'bought' : 'failed';
  }
}

async function restore(plugin: StorePlugin): Promise<RestoreOutcome> {
  try {
    await plugin.restore();
    return (await askWhatIsOwned(plugin)) ? 'restored' : 'nothingToRestore';
  } catch {
    return 'failed';
  }
}
