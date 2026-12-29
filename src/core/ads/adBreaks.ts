const SHIFTS_PER_AD = 3;

/** Counts the shifts since the last ad. One that could not be shown stays due until it can. */
export function isAdDue(shiftsSinceAd: number): boolean {
  return shiftsSinceAd >= SHIFTS_PER_AD;
}
