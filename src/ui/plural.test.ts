import { describe, expect, it } from 'vitest';
import { parcels } from './plural';

describe('parcels', () => {
  it.each([
    [1, '1 paczka'],
    [3, '3 paczki'],
    [6, '6 paczek'],
    [12, '12 paczek'],
    [22, '22 paczki'],
  ])('%i', (count, expected) => {
    expect(parcels(count)).toBe(expected);
  });
});
