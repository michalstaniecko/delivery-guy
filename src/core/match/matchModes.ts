/** `coop` adds up the points of everyone; in `race` each player keeps their own. */
export const MATCH_MODES = ['coop', 'race'] as const;
export type MatchMode = (typeof MATCH_MODES)[number];

export type MatchPhase = 'countdown' | 'driving' | 'finished';

export function parseMatchMode(value: unknown): MatchMode | undefined {
  return MATCH_MODES.find((mode) => mode === value);
}
