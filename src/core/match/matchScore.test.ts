import { describe, expect, it } from 'vitest';
import { CLEAN_RECORD } from '../roadRules/drivingRecord';
import { playerPoints, rewardFor, teamPoints, teamStars } from './matchScore';

describe('rewardFor', () => {
  it('pays more for a quick and clean delivery', () => {
    expect(rewardFor(0, true).points).toBe(175);
    expect(rewardFor(0.5, true).points).toBe(150);
    expect(rewardFor(1, false).points).toBe(100);
  });
});

describe('playerPoints', () => {
  it('adds driving in lane and takes away penalties', () => {
    const offences = { wrongWay: 1, onSidewalk: 2, collision: 1 };
    expect(playerPoints(300, { metresInLane: 105, offences })).toBe(300 + 10 - 20 - 20 - 25);
    expect(playerPoints(0, { ...CLEAN_RECORD, offences })).toBeLessThan(0);
  });
});

describe('teamPoints', () => {
  it('adds up the players and takes away missed orders, never below zero', () => {
    expect(teamPoints([300, -20, 120], 1)).toBe(350);
    expect(teamPoints([10], 3)).toBe(0);
  });
});

describe('teamStars', () => {
  it.each([
    [0, 0, 0],
    [4, 6, 0],
    [5, 5, 1],
    [6, 2, 2],
    [9, 1, 3],
    [3, 0, 3],
  ])('%i delivered and %i missed earn %i', (delivered, missed, stars) => {
    expect(teamStars(delivered, missed)).toBe(stars);
  });
});
