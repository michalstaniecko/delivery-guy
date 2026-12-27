import { describe, expect, it } from 'vitest';
import { TRAFFIC_KIND_IDS } from '../traffic/trafficKinds';
import { crewPaints, trafficPaint, usualPaint } from './paints';
import paintsFile from './paints.json';
import { VEHICLE_IDS } from './vehicles';

describe('paints', () => {
  it('are colours that every model has several of', () => {
    expect(Object.keys(paintsFile).sort()).toEqual([...VEHICLE_IDS, ...TRAFFIC_KIND_IDS].sort());
    for (const colours of Object.values(paintsFile)) {
      expect(new Set(colours).size).toBe(colours.length);
      expect(colours.length).toBeGreaterThanOrEqual(3);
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

describe('crewPaints', () => {
  it('tells apart players with the same car', () => {
    const paints = crewPaints([
      ['ann', 'van'],
      ['ben', 'pickup'],
      ['cat', 'van'],
    ]);
    expect(paints.get('ann')).toBe(usualPaint('van'));
    expect(paints.get('ben')).toBe(usualPaint('pickup'));
    expect(paints.get('cat')).not.toBe(usualPaint('van'));
  });
});
