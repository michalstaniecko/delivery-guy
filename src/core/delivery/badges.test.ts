import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../car/simulation';
import { layoutBadges, pointAroundBox, shownMetres, type BadgeRequest } from './badges';

const VIEW = { x: 100, y: 100, width: 800, height: 400 };
const LIFT = 50;

function request(id: string, x: number, y: number): BadgeRequest {
  return {
    target: {
      id,
      position: { x, y },
      distance: 1000,
      isPermanent: false,
      isNearest: false,
      isInView: true,
    },
    anchor: { x, y: y - LIFT },
    size: { width: 120, height: 30 },
    isAtEdge: false,
  };
}

describe('layoutBadges', () => {
  it('hangs the badge at its anchor, pointing down at the target', () => {
    const [badge] = layoutBadges([request('A', 300, 300)], VIEW);
    expect(badge).toMatchObject({ x: 300, y: 250 });
    expect(badge!.angle).toBeCloseTo(Math.PI / 2);
  });

  it('keeps the whole badge between the sides of the view', () => {
    const [badge] = layoutBadges([request('A', 990, 300 + LIFT)], VIEW);
    expect(badge).toMatchObject({ x: 900 - 120 / 2, y: 300 });
  });

  it('raises only the badges that would cover the obstacle', () => {
    const obstacle = { x: 0, y: 400, width: 300, height: 200 };
    const requests = [request('above', 200, 540), request('beside', 700, 540)];
    const [above, beside] = layoutBadges(requests, VIEW, obstacle).sort((a, b) => a.x - b.x);
    expect(above!.y + 30 / 2).toBeLessThan(obstacle.y);
    expect(beside!.y).toBe(540 - LIFT);
  });

  it.each([
    ['in the middle', 300],
    ['at the bottom', 2900],
  ])('stacks badges that would overlap %s, inside the view', (_name, y) => {
    const requests = ['A', 'B', 'C'].map((id, i) => request(id, 500, y + i));
    const rows = layoutBadges(requests, VIEW)
      .map((badge) => badge.y)
      .sort((a, b) => a - b);
    expect(rows[1]! - rows[0]!).toBeGreaterThanOrEqual(30);
    expect(rows[2]! - rows[1]!).toBeGreaterThanOrEqual(30);
    expect(rows[2]).toBeLessThanOrEqual(VIEW.y + VIEW.height);
  });
});

describe('pointAroundBox', () => {
  const box = { width: 100, height: 40 };

  it.each([
    [0, { x: 60, y: 0 }],
    [Math.PI / 2, { x: 0, y: 30 }],
    [Math.PI, { x: -60, y: 0 }],
    [-Math.PI / 4, { x: 30, y: -30 }],
  ])('angle %f', (angle, expected) => {
    const point = pointAroundBox(box, angle, 10);
    expect(point.x).toBeCloseTo(expected.x);
    expect(point.y).toBeCloseTo(expected.y);
  });
});

describe('shownMetres', () => {
  it('rounds to five metres', () => {
    expect(shownMetres(83 * SIMULATION.pixelsPerMetre)).toBe(85);
  });
});
