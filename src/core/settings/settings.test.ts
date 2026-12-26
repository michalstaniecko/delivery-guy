import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, DEFAULT_TOUCH_SETTINGS, parseSettings, type Settings } from './settings';

describe('parseSettings', () => {
  it('keeps valid saved settings', () => {
    const saved: Settings = {
      pointers: 'nearest',
      showDistances: false,
      camera: 'far',
      showControls: false,
      touchSteering: 'stick',
    };
    expect(parseSettings(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });

  it.each([undefined, null, 'text', 7, []])('uses the defaults for %j', (saved) => {
    expect(parseSettings(saved)).toEqual(DEFAULT_SETTINGS);
  });

  it('fills gaps with the defaults of the device', () => {
    expect(parseSettings({ camera: 'far' }, DEFAULT_TOUCH_SETTINGS)).toEqual({
      ...DEFAULT_TOUCH_SETTINGS,
      camera: 'far',
    });
  });

  it('replaces only the fields it does not understand', () => {
    expect(parseSettings({ pointers: 'laser', camera: 'near', showDistances: 'no' })).toEqual({
      ...DEFAULT_SETTINGS,
      camera: 'near',
    });
  });
});
