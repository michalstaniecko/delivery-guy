import { describe, expect, it } from 'vitest';
import { carCorners } from '../car/carBody';
import { VAN } from '../car/carSpec';
import type { CarState } from '../car/types';
import { mapFiles } from '../world/worldFiles';
import { polygonsOverlap } from '../polygon';
import { buildLaneNetwork } from '../traffic/laneNetwork';
import { parkAtStart } from './startingGrid';
import { readTestLevel } from './testLevel';

describe('parkAtStart', () => {
  it.each(mapFiles())('finds a free place on the road for eight vans: %s', (file) => {
    const level = readTestLevel(file);
    const network = buildLaneNetwork(level.map);
    const cars: CarState[] = [];
    for (let i = 0; i < 8; i++) cars.push(parkAtStart(level, network, cars));
    for (const [i, car] of cars.entries()) {
      const corners = carCorners(car, VAN);
      expect(corners.every((corner) => !level.map.isSolidAt(corner))).toBe(true);
      for (const other of cars.slice(i + 1)) {
        expect(polygonsOverlap(corners, carCorners(other, VAN), 0)).toBe(false);
      }
    }
  });
});
