import { describe, expect, it } from 'vitest';
import { TRAFFIC_KIND_IDS } from '../traffic/trafficKinds';
import { trafficPaint } from './paints';
import paintsFile from './paints.json';
import { VEHICLE_IDS } from './vehicles';

describe('paints', () => {
  it('are colours, several of them for each model in the traffic', () => {
    expect(Object.keys(paintsFile).sort()).toEqual([...VEHICLE_IDS, ...TRAFFIC_KIND_IDS].sort());
    for (const id of TRAFFIC_KIND_IDS) {
      expect(paintsFile[id].length).toBeGreaterThanOrEqual(3);
    }
    for (const colours of Object.values(paintsFile)) {
      expect(new Set(colours).size).toBe(colours.length);
      for (const colour of colours) expect(colour).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe('trafficPaint', () => {
  it('stays the same for a vehicle and differs between vehicles of a kind', () => {
    const paint = () => Array.from({ length: 40 }, (_, id) => trafficPaint('sedan', id));
    expect(paint()).toEqual(paint());
    expect(new Set(paint()).size).toBe(paintsFile.sedan.length);
  });
});
