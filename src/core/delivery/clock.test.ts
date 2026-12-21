import { expect, it } from 'vitest';
import { formatClock } from './clock';

it.each([
  [180, '3:00'],
  [65.9, '1:05'],
  [0, '0:00'],
])('formats %f s as %s', (seconds, text) => {
  expect(formatClock(seconds)).toBe(text);
});
