import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../car/simulation';
import { layoutWaypoints, pointAroundBox, shownMetres, type WaypointTarget } from './waypoints';

const VIEW = { x: 100, y: 100, width: 800, height: 400 };
const LIFT = 50;

function target(id: string, x: number, y: number, distance = 1000): WaypointTarget {
  return {
    id,
    position: { x, y },
    badgeAnchor: { x, y: y - LIFT },
    badgeSize: { width: 120, height: 30 },
    distance,
    isPermanent: false,
  };
}

describe('layoutWaypoints', () => {
  it('hangs the badge over a target in view, pointing down at it', () => {
    const [waypoint] = layoutWaypoints([target('A', 300, 300)], VIEW, 'all');
    expect(waypoint).toMatchObject({ x: 300, y: 250, isAtEdge: false });
    expect(waypoint!.angle).toBeCloseTo(Math.PI / 2);
  });

  it('keeps the badge at the edge for a target out of view, pointing towards it', () => {
    const [waypoint] = layoutWaypoints([target('A', 5000, 300 + LIFT)], VIEW, 'all');
    expect(waypoint).toMatchObject({ x: 900 - 120 / 2, y: 300, isAtEdge: true });
    expect(waypoint!.angle).toBeCloseTo(0, 1);
  });

  it('marks only the nearest target', () => {
    const targets = [target('A', 5000, 300, 900), target('B', -5000, 300, 400)];
    const nearest = layoutWaypoints(targets, VIEW, 'all').filter(({ isNearest }) => isNearest);
    expect(nearest.map(({ id }) => id)).toEqual(['B']);
  });

  it.each([
    ['all', ['far', 'near', 'visible']],
    ['nearest', ['near', 'visible']],
    ['off', ['visible']],
  ] as const)('mode %s shows %j', (mode, expected) => {
    const targets = [
      target('far', 5000, 300, 900),
      target('near', -5000, 300, 400),
      target('visible', 500, 300, 500),
    ];
    const ids = layoutWaypoints(targets, VIEW, mode).map(({ id }) => id);
    expect(ids.sort()).toEqual(expected);
  });

  it.each(['all', 'nearest', 'off'] as const)('mode %s keeps a permanent target', (mode) => {
    const depot = { ...target('depot', -5000, 300, 100), isPermanent: true };
    const waypoints = layoutWaypoints([depot, target('A', 5000, 300, 900)], VIEW, mode);
    expect(waypoints.find(({ id }) => id === 'depot')).toMatchObject({ isNearest: false });
  });

  it('marks a permanent target as the nearest when there is no other', () => {
    const depot = { ...target('depot', -5000, 300), isPermanent: true };
    expect(layoutWaypoints([depot], VIEW, 'all')).toMatchObject([{ isNearest: true }]);
  });

  it.each([
    ['in the middle of an edge', 300],
    ['in a lower corner', 2900],
  ])('stacks badges that would overlap %s, inside the view', (_name, y) => {
    const targets = ['A', 'B', 'C'].map((id, i) => target(id, 5000, y + i));
    const rows = layoutWaypoints(targets, VIEW, 'all')
      .map((waypoint) => waypoint.y)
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
