import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, parseSettings, type Settings } from './settings';

describe('parseSettings', () => {
  it('keeps valid saved settings', () => {
    const saved: Settings = {
      guidedTargets: 'nearest',
      showDistances: false,
      showControls: false,
      touchSteering: 'stick',
      sound: 'quiet',
    };
    expect(parseSettings(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });

  it.each([undefined, null, 'text', 7, []])('uses the defaults for %j', (saved) => {
    expect(parseSettings(saved)).toEqual(DEFAULT_SETTINGS);
  });

  it('ignores the old choice of arrows, which a phone saved without being asked', () => {
    expect(parseSettings({ pointers: 'nearest' })).toEqual(DEFAULT_SETTINGS);
  });

  it('drops the camera distance that players could choose before', () => {
    expect(parseSettings({ camera: 'far' })).toEqual(DEFAULT_SETTINGS);
  });

  it('replaces only the fields it does not understand', () => {
    const saved = { guidedTargets: 'laser', touchSteering: 'stick', showDistances: 'no' };
    expect(parseSettings(saved)).toEqual({ ...DEFAULT_SETTINGS, touchSteering: 'stick' });
  });
});
