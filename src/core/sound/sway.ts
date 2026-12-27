/** A wave that takes `seconds` to come round, with its share of the whole. */
type Wave = readonly [seconds: number, share: number];

/**
 * Drifts between about -1 and 1 like something held by hand. The waves last times that have no
 * common multiple, so the ear finds no pattern.
 */
export function sway(seconds: number, waves: readonly Wave[]): number {
  return waves.reduce((sum, [period, share], i) => {
    return sum + share * Math.sin((2 * Math.PI * seconds) / period + i * 2);
  }, 0);
}
