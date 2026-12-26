const PASSES = 60;

export interface Stretch {
  /** Middle of the stretch, as a distance along a closed line. */
  at: number;
  length: number;
}

/**
 * Pushes neighbours on a closed line apart by equal parts, over and over, until there is a `gap`
 * between any two.
 */
export function spreadAlong<Item extends Stretch>(
  lineLength: number,
  stretches: readonly Item[],
  gap: number,
): Item[] {
  const sorted = stretches.map((stretch) => ({ ...stretch })).sort((a, b) => a.at - b.at);
  if (sorted.length < 2) return sorted;
  for (let pass = 0; pass < PASSES; pass++) {
    let hasMoved = false;
    sorted.forEach((stretch, index) => {
      const isLast = index === sorted.length - 1;
      const next = sorted[isLast ? 0 : index + 1]!;
      const space = next.at + (isLast ? lineLength : 0) - stretch.at;
      const missing = (stretch.length + next.length) / 2 + gap - space;
      if (missing <= 0.01) return;
      stretch.at -= missing / 2;
      next.at += missing / 2;
      hasMoved = true;
    });
    if (!hasMoved) break;
  }
  return sorted;
}
