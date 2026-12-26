import { describe, expect, it } from 'vitest';
import { seededRandom } from '../traffic/random';
import { formatRoomCode, parseRoomCode, randomRoomCode } from './roomCode';

describe('room codes', () => {
  it('always have six digits, also at the ends of the range', () => {
    expect(randomRoomCode(() => 0)).toBe('100000');
    expect(randomRoomCode(() => 1 - Number.EPSILON)).toBe('999999');
    const random = seededRandom(1);
    for (let i = 0; i < 100; i++) expect(parseRoomCode(randomRoomCode(random))).toBeDefined();
  });

  it.each(['482913', '482 913', ' 482-913 '])('can be typed as "%s"', (typed) => {
    expect(parseRoomCode(typed)).toBe('482913');
  });

  it.each(['', '48291', '4829133', '48a913', '082913'])('cannot be "%s"', (typed) => {
    expect(parseRoomCode(typed)).toBeUndefined();
  });

  it('are shown in two groups', () => {
    expect(formatRoomCode('482913')).toBe('482 913');
  });
});
