import { isAdDue } from '../core/ads/adBreaks';
import { hasFullVersion } from '../store/fullVersion';
import { findAdPlugin, type AdConsent, type AdPlugin } from './adPlugin';

let consent: AdConsent = { canShowAds: false, canBeChanged: false };
let loading: 'none' | 'loading' | 'loaded' = 'none';
let shiftsSinceAd = 0;
let isShowing = false;

export const isAdShowing = (): boolean => isShowing;

/** Once per start of the app, as the consent can expire or the law can change. */
export async function prepareAds(): Promise<void> {
  const plugin = findAdPlugin();
  if (!plugin || hasFullVersion()) return;
  try {
    consent = await plugin.askForConsent();
    await loadAd(plugin);
  } catch (error) {
    console.warn('The game goes on without ads', error);
  }
}

export function countFinishedShift(): void {
  shiftsSinceAd++;
  const plugin = findAdPlugin();
  if (plugin) void loadAd(plugin);
}

/** Shows an ad if one is due, and continues when the player has closed it. */
export function takeAdBreak(proceed: () => void): void {
  if (isShowing) return;
  const plugin = findAdPlugin();
  const isReady = loading === 'loaded' && isAdDue(shiftsSinceAd) && !hasFullVersion();
  if (plugin && isReady) void showAd(plugin).then(proceed);
  else proceed();
}

/** Undefined where the player has no ads or no say in them. */
export function findConsentForm(): (() => void) | undefined {
  const plugin = findAdPlugin();
  if (!plugin || !consent.canBeChanged || hasFullVersion()) return undefined;
  return () =>
    void plugin
      .changeConsent()
      .catch((error: unknown) => console.warn('The consent form did not open', error));
}

async function loadAd(plugin: AdPlugin): Promise<void> {
  if (loading !== 'none' || !consent.canShowAds || hasFullVersion()) return;
  loading = 'loading';
  try {
    await plugin.load();
    loading = 'loaded';
  } catch (error) {
    loading = 'none';
    console.warn('No ad this time', error);
  }
}

async function showAd(plugin: AdPlugin): Promise<void> {
  isShowing = true;
  try {
    await plugin.show();
    shiftsSinceAd = 0;
  } catch (error) {
    console.warn('The ad could not be shown', error);
  }
  isShowing = false;
  loading = 'none';
  void loadAd(plugin);
}
