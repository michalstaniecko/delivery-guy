import { SHIFT_RULES, type ShiftState } from './shift';

export const SCORE_RULES = {
  pointsPerParcel: 100,
  /** Paid only once every parcel is delivered. */
  pointsPerSecondLeft: 5,
  parcelsForFirstStar: 3,
  /** Delivering everything within this time earns the third star. */
  threeStarSeconds: 105,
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
): ShiftResult {
  const delivered = deliveredIds.length;
  const timeBonus =
    delivered === total ? Math.floor(secondsLeft) * SCORE_RULES.pointsPerSecondLeft : 0;
  const secondsUsed = SHIFT_RULES.durationSeconds - secondsLeft;
  return {
    delivered,
    total,
    secondsUsed,
    points: delivered * SCORE_RULES.pointsPerParcel + timeBonus,
    stars: starsFor(delivered, total, secondsUsed),
  };
}

function starsFor(delivered: number, total: number, secondsUsed: number): ShiftResult['stars'] {
  if (delivered === total) return secondsUsed <= SCORE_RULES.threeStarSeconds ? 3 : 2;
  return delivered >= SCORE_RULES.parcelsForFirstStar ? 1 : 0;
}
