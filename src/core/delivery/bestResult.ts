import type { ShiftResult } from './score';

/** The player's record on one map. */
export type BestResult = Pick<ShiftResult, 'points' | 'stars'>;

export function parseBestResult(saved: unknown): BestResult | undefined {
  if (typeof saved !== 'object' || saved === null) return undefined;
  const { points, stars } = saved as Partial<Record<keyof BestResult, unknown>>;
  const isValid =
    Number.isInteger(points) && (stars === 0 || stars === 1 || stars === 2 || stars === 3);
  return isValid ? { points: points as number, stars } : undefined;
}

/** A shift without a single delivery sets no record, however well the player drove. */
export function isNewBest(
  { points, delivered }: Pick<ShiftResult, 'points' | 'delivered'>,
  best: BestResult | undefined,
): boolean {
  return delivered > 0 && points > (best?.points ?? 0);
}
