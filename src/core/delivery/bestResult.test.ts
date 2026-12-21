import { describe, expect, it } from 'vitest';
import { isNewBest, parseBestResult } from './bestResult';

describe('parseBestResult', () => {
  it('reads a saved record', () => {
    expect(parseBestResult({ points: 975, stars: 3 })).toEqual({ points: 975, stars: 3 });
  });

  it.each([undefined, null, {}, { points: 'many', stars: 1 }, { points: 100, stars: 9 }])(
    'ignores %j',
    (saved) => {
      expect(parseBestResult(saved)).toBeUndefined();
    },
  );
});

describe('isNewBest', () => {
  it.each([
    ['the first delivery ever', 100, undefined, true],
    ['nothing delivered', 0, undefined, false],
    ['more points', 700, 600, true],
    ['the same points', 600, 600, false],
  ])('%s', (_name, points, best, expected) => {
    const record = best === undefined ? undefined : { points: best, stars: 1 as const };
    expect(isNewBest({ points, stars: 1 }, record)).toBe(expected);
  });
});
