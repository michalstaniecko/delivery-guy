import { AdMobPlusEvents } from '@capgo/capacitor-admob';
import { beforeEach, expect, it, vi } from 'vitest';
import { findAdPlugin } from './adPlugin';

const phone = vi.hoisted(() => ({
  show: vi.fn(async () => {}),
  listeners: new Map<string, (payload: unknown) => void>(),
  removeListener: vi.fn(async () => {}),
}));

vi.mock('../lan/lanPlugin', () => ({ isInApp: () => true }));
vi.mock('@capgo/capacitor-admob', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  AdMob: {
    addListener: async (event: string, listener: (payload: unknown) => void) => {
      phone.listeners.set(event, listener);
      return { remove: phone.removeListener };
    },
  },
  InterstitialAd: class {
    load = async () => {};
    show = phone.show;
  },
}));

const plugin = findAdPlugin()!;

beforeEach(async () => {
  vi.clearAllMocks();
  phone.listeners.clear();
  await plugin.load();
});

/** The phone tells what became of an ad only after it has agreed to show it. */
async function showUntil(event: string): Promise<void> {
  const shown = plugin.show();
  await vi.waitFor(() => expect(phone.show).toHaveBeenCalled());
  phone.listeners.get(event)!({ adId: 1, code: 1, message: 'The ad has expired' });
  return shown;
}

it('is done once the player has closed the ad', async () => {
  await expect(showUntil(AdMobPlusEvents.InterstitialDismiss)).resolves.toBeUndefined();
  expect(phone.removeListener).toHaveBeenCalledTimes(2);
});

it('fails when the ad could not be shown, so that it stays due', async () => {
  await expect(showUntil(AdMobPlusEvents.InterstitialShowFail)).rejects.toThrow(
    'The ad has expired',
  );
  expect(phone.removeListener).toHaveBeenCalledTimes(2);
});
