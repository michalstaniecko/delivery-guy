import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../car/simulation';
import type { Vec2 } from '../iso';
import { exitPoint, layoutEdgeMarks, markLength } from './edgeMarks';
import type { GuidedTarget } from './targets';

const FRAME = { x: 0, y: 0, width: 400, height: 600 };
const CAR = { x: 200, y: 300 };

const target = (id: string, position: Vec2): GuidedTarget => ({
  id,
  position,
  distance: 100 * SIMULATION.pixelsPerMetre,
  isPermanent: false,
  isNearest: false,
  isInView: false,
});

describe('exitPoint', () => {
  it.each([
    [
      { x: 1200, y: 300 },
      { x: 400, y: 300 },
    ],
    [
      { x: 200, y: -900 },
      { x: 200, y: 0 },
    ],
    [
      { x: -200, y: 500 },
      { x: 0, y: 400 },
    ],
  ])('leaves towards %o', (to, expected) => {
    expect(exitPoint(CAR, to, FRAME)).toEqual(expected);
  });

  it('starts inside even when the car is not', () => {
    expect(exitPoint({ x: -50, y: 300 }, { x: -500, y: 300 }, FRAME)).toEqual({ x: 0, y: 300 });
  });
});

describe('layoutEdgeMarks', () => {
  it('centres the mark on the way to the target', () => {
    const [mark] = layoutEdgeMarks([target('A', { x: 1200, y: 300 })], CAR, FRAME);
    expect(mark!.middle.x).toBeCloseTo(400);
    expect(mark!.middle.y).toBeCloseTo(300);
  });

  it.each([
    ['on one side', { x: 5000, y: 300 }],
    ['in a corner', { x: 5000, y: 7500 }],
    ['where the edge closes', { x: -5000, y: -7500 }],
  ])('keeps marks of many targets apart %s', (_where, position) => {
    const targets = Array.from({ length: 8 }, (_, i) =>
      target(`${i}`, { x: position.x + i, y: position.y }),
    );
    const marks = layoutEdgeMarks(targets, CAR, FRAME);
    expect(marks).toHaveLength(8);
    for (const mark of marks) {
      for (const other of marks) {
        if (mark === other) continue;
        const distances = mark.path.flatMap((a) =>
          other.path.map((b) => Math.hypot(a.x - b.x, a.y - b.y)),
        );
        expect(Math.min(...distances)).toBeGreaterThan(8);
      }
    }
  });
});

describe('markLength', () => {
  it('grows on the way to the target, within limits', () => {
    const lengths = [1000, 220, 120, 30, 0].map((m) => markLength(m * SIMULATION.pixelsPerMetre));
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
    expect(lengths[0]).toBe(lengths[1]);
    expect(lengths[3]).toBe(lengths[4]);
    expect(lengths[2]).toBeGreaterThan(lengths[1]!);
  });
});
