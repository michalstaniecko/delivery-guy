import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as AdBreaks from './adBreaks';
import type { AdPlugin } from './adPlugin';

let owned = false;
vi.mock('../store/fullVersion', () => ({ hasFullVersion: () => owned }));

const plugin = {
  askForConsent: vi.fn<AdPlugin['askForConsent']>(),
  changeConsent: vi.fn<AdPlugin['changeConsent']>(),
  load: vi.fn<AdPlugin['load']>(),
  show: vi.fn<AdPlugin['show']>(),
};

/** Fresh every time, as the counting lasts as long as the app runs. */
let ads: typeof AdBreaks;

beforeEach(async () => {
  owned = false;
  vi.spyOn(console, 'warn').mockReturnValue();
  vi.stubGlobal('window', { __DG_AD_PLUGIN__: plugin });
  vi.resetModules();
  plugin.askForConsent.mockReset().mockResolvedValue({ canShowAds: true, canBeChanged: true });
  plugin.load.mockReset().mockResolvedValue();
  plugin.show.mockReset().mockResolvedValue();
  ads = await import('./adBreaks');
});

async function finishShifts(count: number): Promise<void> {
  for (let shift = 0; shift < count; shift++) {
    ads.countFinishedShift();
    await new Promise<void>((resolve) => ads.takeAdBreak(resolve));
  }
}

describe('ads between shifts', () => {
  it('come after every third shift', async () => {
    await ads.prepareAds();
    await finishShifts(2);
    expect(plugin.show).toHaveBeenCalledTimes(0);
    await finishShifts(1);
    expect(plugin.show).toHaveBeenCalledTimes(1);
    await finishShifts(3);
    expect(plugin.show).toHaveBeenCalledTimes(2);
  });

  it('hold the next shift until the player closes the ad', async () => {
    let close!: () => void;
    plugin.show.mockReturnValue(new Promise<void>((resolve) => (close = resolve)));
    await ads.prepareAds();
    await finishShifts(2);
    ads.countFinishedShift();
    const begin = vi.fn();
    ads.takeAdBreak(begin);
    ads.takeAdBreak(begin);
    expect(ads.isAdShowing()).toBe(true);
    expect(begin).not.toHaveBeenCalled();
    close();
    await vi.waitFor(() => expect(begin).toHaveBeenCalledTimes(1));
    expect(ads.isAdShowing()).toBe(false);
  });

  it('do not appear in the full version, also when it was bought during the game', async () => {
    await ads.prepareAds();
    owned = true;
    await finishShifts(3);
    expect(plugin.show).not.toHaveBeenCalled();
    expect(ads.findConsentForm()).toBeUndefined();
  });

  it('are not even loaded without consent', async () => {
    plugin.askForConsent.mockResolvedValue({ canShowAds: false, canBeChanged: true });
    await ads.prepareAds();
    await finishShifts(3);
    expect(plugin.load).not.toHaveBeenCalled();
    expect(ads.findConsentForm()).toBeDefined();
  });

  it('never stop the game when loading or showing fails', async () => {
    plugin.load.mockRejectedValueOnce(new Error('No connection'));
    plugin.show.mockRejectedValueOnce(new Error('Broken ad'));
    await ads.prepareAds();
    await finishShifts(4);
    expect(plugin.show).toHaveBeenCalledTimes(2);
  });
});
