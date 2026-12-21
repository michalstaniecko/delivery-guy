import { describe, expect, it } from 'vitest';
import { tileCenterToWorld } from '../iso';
import { parseCityMap } from '../map/cityMap';
import type { MapLegend } from '../world/elements';
import { isInPlace, parsePlaces, placeCentre, type Place } from './places';

const legend: MapLegend = {
  '#': { ground: { id: 'road', group: 'roads', images: ['road'], solid: false } },
  '~': { ground: { id: 'water', group: 'water', images: ['water'], solid: true } },
};
const map = parseCityMap(['####', '####', '###~'], legend);
const place = (id: string, col: number, row: number): Place => ({
  ...{ id, name: id, col, row },
  ...{ cols: 2, rows: 2 },
});

describe('parsePlaces', () => {
  it('accepts places on open ground', () => {
    const places = { depot: place('M', 0, 0), deliveries: [place('A', 2, 0)] };
    expect(parsePlaces(places, map)).toEqual(places);
  });

  it('rejects solid or missing tiles, repeated ids and an empty list', () => {
    const depot = place('M', 0, 0);
    const parse = (...deliveries: Place[]) => parsePlaces({ depot, deliveries }, map);
    expect(() => parse(place('A', 2, 1))).toThrow(/col 3, row 2/);
    expect(() => parse(place('A', 3, 0))).toThrow(/'A'/);
    expect(() => parse({ ...place('A', 2, 0), cols: 0 })).toThrow(/at least one tile/);
    expect(() => parse(place('M', 2, 0))).toThrow(/twice/);
    expect(() => parse()).toThrow(/at least one delivery/);
  });
});

describe('isInPlace', () => {
  it('covers whole tiles, up to their edges', () => {
    const target = place('A', 1, 0);
    const isIn = (col: number, row: number) => isInPlace(tileCenterToWorld({ col, row }), target);
    expect(placeCentre(target)).toEqual({ col: 1.5, row: 0.5 });
    expect([isIn(1.5, 0.5), isIn(0.6, -0.4), isIn(2.4, 1.4)]).toEqual([true, true, true]);
    expect([isIn(0.4, 0), isIn(2.6, 0), isIn(1, 1.6)]).toEqual([false, false, false]);
  });
});
