import { describe, expect, it } from 'vitest';
import { pointAtOffscreen } from './edgePointer';

const view = { x: 100, y: 0, width: 400, height: 200 };

describe('pointAtOffscreen', () => {
  it('needs no pointer for a target in view', () => {
    expect(pointAtOffscreen({ x: 450, y: 20 }, view)).toBeUndefined();
  });

  it.each([
    [
      { x: 1300, y: 100 },
      { x: 500, y: 100, angle: 0 },
    ],
    [
      { x: 300, y: 900 },
      { x: 300, y: 200, angle: Math.PI / 2 },
    ],
    [
      { x: -500, y: 100 },
      { x: 100, y: 100, angle: Math.PI },
    ],
    [
      { x: 700, y: 300 },
      { x: 500, y: 200, angle: Math.atan2(200, 400) },
    ],
  ])('points from the edge towards %o', (target, expected) => {
    const pointer = pointAtOffscreen(target, view)!;
    expect(pointer.x).toBeCloseTo(expected.x);
    expect(pointer.y).toBeCloseTo(expected.y);
    expect(pointer.angle).toBeCloseTo(expected.angle);
  });
});
