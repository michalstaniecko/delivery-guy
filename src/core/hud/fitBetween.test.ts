import { describe, expect, it } from 'vitest';
import { fitBetween } from './fitBetween';

const LINE = 1000;
const ROOMS = [
  { start: 100, end: 400 },
  { start: 600, end: 900 },
];
const GAP = 10;

const fit = (...stretches: { at: number; length: number }[]) =>
  fitBetween(LINE, stretches, ROOMS, GAP);
const many = (count: number, at: number) =>
  Array.from({ length: count }, (_, i) => ({ at: at + i / 10, length: 80 }));

describe('fitBetween', () => {
  it('leaves a stretch that fits where it wants to be', () => {
    expect(fit({ at: 250, length: 80 })).toEqual([{ at: 250, length: 80 }]);
  });

  it.each([
    ['just before a room', 80, 140],
    ['just after a room', 450, 360],
    ['over the end of the line', 1010, 140],
  ])('moves one %s to its nearer end', (_where, at, expected) => {
    expect(fit({ at, length: 80 })[0]!.at).toBe(expected);
  });

  it('parts two that want the same spot by equal ways', () => {
    const [a, b] = fit({ at: 250, length: 80 }, { at: 250, length: 80 });
    expect(b!.at - a!.at).toBeCloseTo(90);
    expect((a!.at + b!.at) / 2).toBeCloseTo(250);
  });

  it.each([
    ['in the middle', 250],
    ['at an end', 399],
  ])('sends those that do not fit %s to the other room', (_where, at) => {
    const placed = fit(...many(5, at)).sort((a, b) => a.at - b.at);
    expect(placed).toHaveLength(5);
    for (const { at: middle, length } of placed) {
      const isInside = ROOMS.some(
        ({ start, end }) => middle - length / 2 >= start - 0.1 && middle + length / 2 <= end + 0.1,
      );
      expect(isInside).toBe(true);
    }
    placed.slice(1).forEach(({ at: middle }, index) => {
      expect(middle - placed[index]!.at).toBeGreaterThanOrEqual(89.9);
    });
  });

  it('keeps all of them even when there are too many for all rooms', () => {
    expect(fit(...many(12, 250))).toHaveLength(12);
  });

  it('spreads along the whole line without any room', () => {
    expect(fitBetween(LINE, many(2, 250), [], GAP)).toHaveLength(2);
  });
});
