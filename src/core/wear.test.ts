import { describe, expect, it } from 'vitest';
import { wornFlecks } from './wear';

const STYLE = { density: 1, size: [2, 6] } as const;
const squareAt = (x: number) => [
  { x, y: 0 },
  { x: x + 100, y: 0 },
  { x: x + 100, y: 100 },
  { x, y: 100 },
];

describe('wornFlecks', () => {
  it('wears the same shape in the same way and others differently', () => {
    expect(wornFlecks(squareAt(0), STYLE)).toEqual(wornFlecks(squareAt(0), STYLE));
    expect(wornFlecks(squareAt(8), STYLE)).not.toEqual(wornFlecks(squareAt(0), STYLE));
  });

  it('covers the shape with as many flecks as asked for', () => {
    const flecks = wornFlecks(squareAt(0), STYLE);
    expect(Math.abs(flecks.length - 100)).toBeLessThanOrEqual(1);
    for (const { x, y } of flecks.flat()) {
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(-3);
      expect(Math.max(x, y)).toBeLessThanOrEqual(103);
    }
  });

  it('leaves alone what has no area', () => {
    expect(wornFlecks([{ x: 0, y: 0 }], STYLE)).toEqual([]);
  });
});
