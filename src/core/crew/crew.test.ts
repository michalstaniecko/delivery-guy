import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapEntry } from '../map/mapCatalogue';
import { CREW_COLOURS, freeColourNumber, initialsOf } from './crew';

describe('crew colours', () => {
  it('suffice for the largest crew of every map', () => {
    const maps = JSON.parse(
      readFileSync('public/assets/world/maps.json', 'utf8'),
    ) as readonly MapEntry[];
    for (const { maxPlayers } of maps) {
      expect(CREW_COLOURS.length).toBeGreaterThanOrEqual(maxPlayers);
    }
  });

  it('go to new players without repeating one in use', () => {
    expect(freeColourNumber([])).toBe(0);
    expect(freeColourNumber([0, 1])).toBe(2);
    expect(freeColourNumber([0, 2])).toBe(1);
  });
});

describe('initialsOf', () => {
  it.each([
    [
      ['Ola', 'janek'],
      ['O', 'J'],
    ],
    [
      ['Kurier 1', 'Kurier 2', 'Ola'],
      ['1', '2', 'O'],
    ],
    [
      ['Ola', 'Ola', 'Łukasz'],
      ['1', '2', 'Ł'],
    ],
    [
      ['Kurier 1', 'Kurier 2', '1 na mecie'],
      ['1', '2', '3'],
    ],
  ])('tells %j apart as %j', (names, initials) => {
    expect(initialsOf(names)).toEqual(initials);
  });
});
