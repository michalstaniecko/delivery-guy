import { describe, expect, it } from 'vitest';
import { speedToKmh } from '../car/carPhysics';
import { VEHICLE_IDS, VEHICLES } from '../car/vehicles';
import { CLEAN_RECORD } from '../roadRules/drivingRecord';
import { parcelsForFirstStar, SCORE_RULES, scoreShift } from './score';

const GOALS = { durationSeconds: 180, threeStarSeconds: 105 };
const score = (delivered: number, secondsLeft: number, record = CLEAN_RECORD) =>
  scoreShift(
    { deliveredIds: 'ABCDEF'.slice(0, delivered).split(''), secondsLeft },
    record,
    6,
    GOALS,
  );

describe('fragile parcels', () => {
  const crash = (collision: number) => ({
    ...CLEAN_RECORD,
    offences: { ...CLEAN_RECORD.offences, collision },
  });
  const deliverFragile = (collisions: number) =>
    scoreShift({ deliveredIds: ['A'], secondsLeft: 100 }, crash(collisions), 1, {
      ...GOALS,
      maxCollisions: 2,
    });

  it('survive as many collisions as they may', () => {
    expect(deliverFragile(2)).toMatchObject({ stars: 3, isCargoBroken: false });
  });

  it('cost every star when they break', () => {
    expect(deliverFragile(3)).toMatchObject({ stars: 0, isCargoBroken: true });
  });
});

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

  it('adds points for driving in lane and takes them away for offences', () => {
    const offences = { wrongWay: 2, onSidewalk: 1, collision: 1 };
    const { points, breakdown } = score(6, 60, { ...CLEAN_RECORD, metresInLane: 849, offences });
    expect(breakdown).toEqual({
      parcels: 600,
      time: 300,
      driving: 84,
      penalties: { wrongWay: 40, onSidewalk: 10, collision: 25 },
    });
    expect(points).toBe(600 + 300 + 84 - 75);
  });

  it('never goes below zero', () => {
    const offences = { wrongWay: 9, onSidewalk: 0, collision: 9 };
    expect(score(0, 0, { ...CLEAN_RECORD, offences }).points).toBe(0);
  });

  it.each(VEHICLE_IDS)('pays a %s less for a second of driving than for a second saved', (id) => {
    const metresPerSecond = speedToKmh(VEHICLES[id].spec.maxForwardSpeed) / 3.6;
    expect(metresPerSecond / SCORE_RULES.metresInLanePerPoint).toBeLessThan(
      SCORE_RULES.pointsPerSecondLeft,
    );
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
