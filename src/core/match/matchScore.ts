import { SCORE_RULES } from '../delivery/score';
import { OFFENCES, type DrivingRecord } from '../roadRules/drivingRecord';

export const MATCH_SCORE_RULES = {
  pointsPerParcel: SCORE_RULES.pointsPerParcel,
  /** For an order delivered the moment it came in; less the longer the customer waits. */
  maxTip: 50,
  /** For a delivery without a single offence since the last one. */
  cleanDrivingBonus: 25,
  /** Taken from the team for each order that nobody delivered in time. */
  missedOrderPenalty: 50,
  /** Shares of the orders delivered in time that earn one, two and three stars. */
  starShares: [0.5, 0.75, 0.9],
} as const;

export interface Reward {
  points: number;
  isClean: boolean;
}

/** `waitedShare` is the part of the customer's patience already used up, from 0 to 1. */
export function rewardFor(waitedShare: number, isClean: boolean): Reward {
  const { pointsPerParcel, maxTip, cleanDrivingBonus } = MATCH_SCORE_RULES;
  const tip = Math.round(maxTip * (1 - waitedShare));
  return { points: pointsPerParcel + tip + (isClean ? cleanDrivingBonus : 0), isClean };
}

/** Below zero when the penalties exceed everything earned. */
export function playerPoints(
  earnedByDeliveries: number,
  { metresInLane, offences }: Pick<DrivingRecord, 'metresInLane' | 'offences'>,
): number {
  const driving = Math.floor(metresInLane / SCORE_RULES.metresInLanePerPoint);
  const penalties = OFFENCES.map((offence) => offences[offence] * SCORE_RULES.penalties[offence]);
  return earnedByDeliveries + driving - penalties.reduce((sum, points) => sum + points, 0);
}

export function teamPoints(pointsOfPlayers: readonly number[], missedCount: number): number {
  const earned = pointsOfPlayers.reduce((sum, points) => sum + points, 0);
  return Math.max(0, earned - missedCount * MATCH_SCORE_RULES.missedOrderPenalty);
}

export function teamStars(deliveredCount: number, missedCount: number): 0 | 1 | 2 | 3 {
  if (deliveredCount === 0) return 0;
  const share = deliveredCount / (deliveredCount + missedCount);
  const earned = MATCH_SCORE_RULES.starShares.filter((needed) => share >= needed).length;
  return earned as 0 | 1 | 2 | 3;
}
