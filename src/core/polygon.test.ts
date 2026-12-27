import { describe, expect, it } from 'vitest';
import {
  entrySeparation,
  convexHull,
  intersectPolygons,
  polygonContains,
  polygonsOverlap,
  separationOf,
} from './polygon';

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

describe('polygonContains', () => {
  it.each([
    { order: 'one way round', polygon: square(0, 0) },
    { order: 'the other way round', polygon: square(0, 0).reverse() },
  ])('tells inside from outside with corners listed $order', ({ polygon }) => {
    expect(polygonContains(polygon, { x: 1, y: 9 })).toBe(true);
    expect(polygonContains(polygon, { x: 11, y: 9 })).toBe(false);
    expect(polygonContains(polygon, { x: 10, y: 5 })).toBe(false);
  });
});

describe('separationOf', () => {
  it('finds the shortest way to move the second polygon clear', () => {
    const { normal, depth } = separationOf(square(0, 0), square(8, 3));
    expect(normal.x).toBeCloseTo(1);
    expect(normal.y).toBeCloseTo(0);
    expect(depth).toBeCloseTo(2);
  });

  it('gives a negative depth when there is a gap', () => {
    expect(separationOf(square(0, 0), square(0, 14)).depth).toBeCloseTo(-4);
  });
});

describe('intersectPolygons', () => {
  it('returns the shared area', () => {
    const shared = intersectPolygons(square(0, 0), square(8, 3));
    const corners = [...square(8, 3)].map(({ x, y }) => ({
      x: Math.min(x, 10),
      y: Math.min(y, 10),
    }));
    expect(shared).toHaveLength(4);
    expect(shared).toEqual(expect.arrayContaining(corners));
  });

  it('is empty for polygons that are apart', () => {
    expect(intersectPolygons(square(0, 0), square(20, 0))).toEqual([]);
  });
});

describe('entrySeparation', () => {
  const box = (x: number, y: number, width: number, height: number) => [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
  const car = box(0, 0, 60, 30);
  /** Went deep into the front of the car, but is nearer to its side now. */
  const post = box(40, 22, 6, 6);

  it('finds the side through which something small came in', () => {
    const { normal, depth } = entrySeparation(car, post, { x: -500, y: 0 }, 0.05);
    expect(normal.x).toBeCloseTo(1);
    expect(depth).toBeCloseTo(20);
  });

  it.each([
    { name: 'without any motion', velocity: { x: 0, y: 0 } },
    { name: 'when the overlap must be older than the motion', velocity: { x: -100, y: 0 } },
  ])('takes the shortest way out $name', ({ velocity }) => {
    const { normal, depth } = entrySeparation(car, post, velocity, 0.05);
    expect(normal.y).toBeCloseTo(1);
    expect(depth).toBeCloseTo(8);
  });
});
