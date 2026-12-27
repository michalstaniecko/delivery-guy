import { describe, expect, it } from 'vitest';
import { mapScreenBounds, parseCityMap } from '../map/cityMap';
import { cornerFrame, GROUND_MARGIN, groundCorners } from './groundCorners';
import type { GroundSheet } from './elements';

const sheet: GroundSheet = {
  image: 'ground.webp',
  frameWidth: 198,
  frameHeight: 102,
  pixelRatio: 1.5,
  surfaces: ['grass', 'road', 'water'],
  plainFrames: { grass: [0, 81], road: [40], water: [80] },
};
const ground = (id: string) => ({ ground: { id, group: id, solid: false } });
const legend = { '.': ground('grass'), '#': ground('road'), '~': ground('water') };

describe('cornerFrame', () => {
  it('numbers every mix of surfaces', () => {
    const frame = cornerFrame(sheet, ['road', 'grass', 'water', 'road'], 0, 0);
    expect(frame).toBe(1 * 27 + 0 * 9 + 2 * 3 + 1);
  });

  it('varies corners inside one surface', () => {
    const frames = Array.from({ length: 40 }, (_, col) =>
      cornerFrame(sheet, ['grass', 'grass', 'grass', 'grass'], col, 2),
    );
    expect(new Set(frames)).toEqual(new Set([0, 81]));
  });
});

describe('groundCorners', () => {
  const map = parseCityMap(['.#', '~#', '.#'], legend);
  const corners = groundCorners(map, sheet);

  it('surround every tile, also those along the edge', () => {
    expect(corners).toHaveLength(3 * 4);
  });

  it('look at the four tiles around them, repeating the outermost ones', () => {
    const inside = corners.find(({ area }) => area.x + 66 === 0 && area.y + 34 === 32);
    expect(inside?.frame).toBe(cornerFrame(sheet, ['grass', 'road', 'road', 'water'], 0, 0));
    const furthestUp = corners[0]!;
    expect([0, 81]).toContain(furthestUp.frame);
    expect(furthestUp.area).toEqual({ x: -66, y: -32 - 34, width: 132, height: 68 });
  });

  it('stay within the map and its margin, apart from the overlap of the images', () => {
    const { x, width } = mapScreenBounds(map);
    const left = Math.min(...corners.map(({ area }) => area.x));
    const right = Math.max(...corners.map(({ area }) => area.x + area.width));
    expect(left).toBe(x - GROUND_MARGIN.width - 2);
    expect(right).toBe(x + width + GROUND_MARGIN.width + 2);
  });
});
