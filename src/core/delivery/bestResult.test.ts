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
    ['the first delivery ever', 1, 100, undefined, true],
    ['nothing delivered, but driven well', 0, 90, undefined, false],
    ['more points', 6, 700, 600, true],
    ['the same points', 6, 600, 600, false],
  ])('%s', (_name, delivered, points, best, expected) => {
    const record = best === undefined ? undefined : { points: best, stars: 1 as const };
    expect(isNewBest({ points, delivered }, record)).toBe(expected);
  });
});
