import { describe, expect, it } from 'vitest';
import { RoundedEdge } from './roundedEdge';

const edge = new RoundedEdge({ x: 10, y: 20, width: 300, height: 200 }, 20);

describe('RoundedEdge', () => {
  it('is as long as its sides and quarter circles', () => {
    expect(edge.length).toBeCloseTo(2 * 260 + 2 * 160 + 2 * Math.PI * 20);
  });

  it.each([
    ['top', { x: 150, y: 20 }],
    ['right', { x: 310, y: 100 }],
    ['bottom', { x: 150, y: 220 }],
    ['left', { x: 10, y: 100 }],
  ])('finds a point on the %s side again', (_side, point) => {
    const found = edge.pointAt(edge.distanceNearest(point));
    expect(found.x).toBeCloseTo(point.x);
    expect(found.y).toBeCloseTo(point.y);
  });

  it.each([
    [
      { x: 310, y: 20 },
      { x: 290, y: 40 },
    ],
    [
      { x: 310, y: 220 },
      { x: 290, y: 200 },
    ],
    [
      { x: 10, y: 220 },
      { x: 30, y: 200 },
    ],
    [
      { x: 10, y: 20 },
      { x: 30, y: 40 },
    ],
  ])('rounds the corner %o', (corner, centre) => {
    const { x, y } = edge.pointAt(edge.distanceNearest(corner));
    expect(Math.hypot(x - centre.x, y - centre.y)).toBeCloseTo(20);
    expect(Math.abs(x - centre.x)).toBeCloseTo(Math.abs(y - centre.y));
  });

  it('takes a point a rounding error away from where the edge closes', () => {
    const phone = new RoundedEdge({ x: 8, y: 8, width: 374, height: 648 }, 22);
    const { x, y } = phone.pointAt(phone.distanceNearest({ x: 29.999999999999996, y: 8 }));
    expect(x).toBeCloseTo(30);
    expect(y).toBeCloseTo(8);
  });

  it('has no gaps, also where it closes', () => {
    for (let at = -30; at < edge.length + 30; at += 5) {
      const from = edge.pointAt(at);
      const to = edge.pointAt(at + 5);
      expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeLessThanOrEqual(5.001);
    }
  });
});
