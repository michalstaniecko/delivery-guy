import { describe, expect, it } from 'vitest';
import { headingToVector, tileCenterToWorld } from '../iso';
import type { MapLegend } from '../world/elements';
import { parseLevel, type LevelFile } from './level';

const legend: MapLegend = {
  '#': { ground: { id: 'road', group: 'roads', images: ['road'], solid: false } },
  '~': { ground: { id: 'water', group: 'water', images: ['water'], solid: true } },
};
const layout = ['###', '###', '##~'];
const spawnAt = (col: number, row: number, direction: string) =>
  ({ layout, spawn: { col, row, direction } }) as LevelFile;

describe('parseLevel', () => {
  it.each([
    ['+col', 2, 1],
    ['-col', 0, 1],
    ['+row', 1, 2],
    ['-row', 1, 0],
  ])('faces the car along %s', (direction, col, row) => {
    const { spawn } = parseLevel(spawnAt(1, 1, direction), legend);
    const from = tileCenterToWorld(spawn.tile);
    const to = tileCenterToWorld({ col, row });
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const forward = headingToVector(spawn.heading);
    expect(forward.x).toBeCloseTo((to.x - from.x) / distance);
    expect(forward.y).toBeCloseTo((to.y - from.y) / distance);
  });

  it('rejects an unknown direction and a spawn on a solid tile or off the map', () => {
    expect(() => parseLevel(spawnAt(1, 1, 'north'), legend)).toThrow(/'north'/);
    expect(() => parseLevel(spawnAt(2, 2, '+col'), legend)).toThrow(/col 2, row 2/);
    expect(() => parseLevel(spawnAt(3, 0, '+col'), legend)).toThrow(/cannot spawn/);
  });

  it('needs time goals on a map with places', () => {
    const place = (id: string, col: number) => ({ id, name: id, col, row: 0, cols: 1, rows: 1 });
    const file = {
      ...spawnAt(1, 1, '+col'),
      places: { depot: place('M', 0), deliveries: [place('A', 2)] },
    };
    const shift = { durationSeconds: 60, threeStarSeconds: 30 };
    expect(parseLevel({ ...file, shift }, legend).delivery?.goals).toEqual(shift);
    expect(() => parseLevel(file, legend)).toThrow(/shift/);
  });
});
