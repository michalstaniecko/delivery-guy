import type { ShiftGoals, ShiftState } from './shift';

export const SCORE_RULES = {
  pointsPerParcel: 100,
  /** Paid only once every parcel is delivered. */
  pointsPerSecondLeft: 5,
} as const;

export interface ShiftResult {
  delivered: number;
  total: number;
  secondsUsed: number;
  points: number;
  stars: 0 | 1 | 2 | 3;
}

export function scoreShift(
  { deliveredIds, secondsLeft }: Pick<ShiftState, 'deliveredIds' | 'secondsLeft'>,
  total: number,
  goals: ShiftGoals,
): ShiftResult {
  const delivered = deliveredIds.length;
  const timeBonus =
    delivered === total ? Math.floor(secondsLeft) * SCORE_RULES.pointsPerSecondLeft : 0;
  const secondsUsed = goals.durationSeconds - secondsLeft;
  return {
    delivered,
    total,
    secondsUsed,
    points: delivered * SCORE_RULES.pointsPerParcel + timeBonus,
    stars: starsFor(delivered, total, secondsUsed <= goals.threeStarSeconds),
  };
}

/** Parcels that earn the first star: half of them. */
export function parcelsForFirstStar(total: number): number {
  return Math.ceil(total / 2);
}

function starsFor(delivered: number, total: number, isFast: boolean): ShiftResult['stars'] {
  if (delivered === total) return isFast ? 3 : 2;
  return delivered >= parcelsForFirstStar(total) ? 1 : 0;
}
