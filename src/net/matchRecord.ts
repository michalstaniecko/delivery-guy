import type { MatchMode } from '../core/match/matchModes';

/** `abandoned` when everyone left before the end. */
export type MatchOutcome = 'finished' | 'abandoned';

export interface NewMatch {
  mapId: string;
  mode: MatchMode;
  players: number;
  /** How long the match lasts unless everyone leaves. */
  seconds: number;
}

/** Nobody has to wait for the writing: it keeps its order and never fails. */
export interface MatchRecord {
  countPlayers(players: number): void;
  end(outcome: MatchOutcome): void;
  /** Resolves once everything so far is written, for a server that is about to stop. */
  settled(): Promise<void>;
}

/** For a room whose matches nobody writes down. */
export const NO_RECORD: MatchRecord = {
  countPlayers: () => {},
  end: () => {},
  settled: async () => {},
};
