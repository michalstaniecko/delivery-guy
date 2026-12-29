import { expect, it } from 'vitest';
import { isAdDue } from './adBreaks';

it.each([
  [0, false],
  [2, false],
  [3, true],
  [4, true],
])('after %i shifts without an ad: %s', (shifts, isDue) => {
  expect(isAdDue(shifts)).toBe(isDue);
});
