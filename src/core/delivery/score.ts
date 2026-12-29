import { OFFENCES, type DrivingRecord, type Offence } from '../roadRules/drivingRecord';
import type { ShiftGoals, ShiftState } from './shift';

export const SCORE_RULES = {
  pointsPerParcel: 100,
  /** Paid only once every parcel is delivered. */
  pointsPerSecondLeft: 5,
  /**
   * Each stretch pays one point. Even the fastest car earns less this way than it loses on
   * the clock, so driving in circles never beats finishing the shift.
   */
  metresInLanePerPoint: 10,
  penalties: { wrongWay: 20, onSidewalk: 10, collision: 25 } satisfies Record<Offence, number>,
} as const;

export interface ScoreBreakdown {
  parcels: number;
  time: number;
  /** For driving on the road in the direction of its lane. */
  driving: number;
  /** Points taken away, as positive numbers. */
  penalties: Readonly<Record<Offence, number>>;
}

export interface ShiftResult {
  delivered: number;
  total: number;
  secondsUsed: number;
  /** Never negative, even when the penalties exceed everything earned. */
  points: number;
  breakdown: ScoreBreakdown;
  stars: 0 | 1 | 2 | 3;
  /** The car crashed more often than the parcels could take, which costs every star. */
  isCargoBroken: boolean;
}

export function isCargoBroken(
  { offences }: Pick<DrivingRecord, 'offences'>,
  { maxCollisions = Infinity }: ShiftGoals,
): boolean {
  return offences.collision > maxCollisions;
}

export function scoreShift(
  { deliveredIds, secondsLeft }: Pick<ShiftState, 'deliveredIds' | 'secondsLeft'>,
  record: Pick<DrivingRecord, 'metresInLane' | 'offences'>,
  total: number,
  goals: ShiftGoals,
): ShiftResult {
  const delivered = deliveredIds.length;
  const secondsUsed = goals.durationSeconds - secondsLeft;
  const isBroken = isCargoBroken(record, goals);
  const breakdown: ScoreBreakdown = {
    parcels: delivered * SCORE_RULES.pointsPerParcel,
    time: delivered === total ? Math.floor(secondsLeft) * SCORE_RULES.pointsPerSecondLeft : 0,
    driving: Math.floor(record.metresInLane / SCORE_RULES.metresInLanePerPoint),
    penalties: {
      wrongWay: penaltyFor('wrongWay', record),
      onSidewalk: penaltyFor('onSidewalk', record),
      collision: penaltyFor('collision', record),
    },
  };
  return {
    delivered,
    total,
    secondsUsed,
    points: sumUp(breakdown),
    breakdown,
    stars: isBroken ? 0 : starsFor(delivered, total, secondsUsed <= goals.threeStarSeconds),
    isCargoBroken: isBroken,
  };
}

/** Parcels that earn the first star: half of them. */
export function parcelsForFirstStar(total: number): number {
  return Math.ceil(total / 2);
}

function penaltyFor(offence: Offence, { offences }: Pick<DrivingRecord, 'offences'>): number {
  return offences[offence] * SCORE_RULES.penalties[offence];
}

function sumUp({ parcels, time, driving, penalties }: ScoreBreakdown): number {
  const lost = OFFENCES.reduce((sum, offence) => sum + penalties[offence], 0);
  return Math.max(0, parcels + time + driving - lost);
}

function starsFor(delivered: number, total: number, isFast: boolean): ShiftResult['stars'] {
  if (delivered === total) return isFast ? 3 : 2;
  return delivered >= parcelsForFirstStar(total) ? 1 : 0;
}
