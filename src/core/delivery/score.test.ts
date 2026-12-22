import { describe, expect, it } from 'vitest';
import { parcelsForFirstStar, scoreShift } from './score';

const GOALS = { durationSeconds: 180, threeStarSeconds: 105 };
const score = (delivered: number, secondsLeft: number) =>
  scoreShift({ deliveredIds: 'ABCDEF'.slice(0, delivered).split(''), secondsLeft }, 6, GOALS);

describe('scoreShift', () => {
  it.each([
    [0, 0, 0, 0],
    [2, 0, 200, 0],
    [3, 0, 300, 1],
    [5, 0, 500, 1],
    [6, 60.9, 900, 2],
    [6, 74.9, 970, 2],
    [6, 75, 975, 3],
    [6, 90, 1050, 3],
  ])('%i parcels with %f s left give %i points and %i stars', (parcels, left, points, stars) => {
    expect(score(parcels, left)).toMatchObject({ points, stars });
  });
});

describe('parcelsForFirstStar', () => {
  it.each([
    [6, 3],
    [7, 4],
    [8, 4],
  ])('takes half of %i parcels: %i', (total, needed) => {
    expect(parcelsForFirstStar(total)).toBe(needed);
  });
});
