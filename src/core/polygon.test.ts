import { describe, expect, it } from 'vitest';
import { convexHull, polygonsOverlap } from './polygon';

const square = (x: number, y: number, size = 10) => [
  { x, y },
  { x: x + size, y },
  { x: x + size, y: y + size },
  { x, y: y + size },
];

describe('convexHull', () => {
  it('keeps only the outline corners', () => {
    const hull = convexHull([...square(0, 0), { x: 5, y: 5 }, { x: 5, y: 0 }]);
    expect(hull).toHaveLength(4);
    expect(hull).toEqual(expect.arrayContaining(square(0, 0)));
  });
});

describe('polygonsOverlap', () => {
  it('detects overlapping and contained polygons', () => {
    expect(polygonsOverlap(square(0, 0), square(5, 5))).toBe(true);
    expect(polygonsOverlap(square(0, 0), square(3, 3, 2))).toBe(true);
  });

  it('separates polygons whose bounding boxes overlap', () => {
    const triangle = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 0, y: 10 },
    ];
    expect(polygonsOverlap(triangle, square(7, 7))).toBe(false);
  });

  it('ignores overlaps no deeper than the minimum', () => {
    expect(polygonsOverlap(square(0, 0), square(7, 0), 3)).toBe(false);
    expect(polygonsOverlap(square(0, 0), square(6, 0), 3)).toBe(true);
  });
});
