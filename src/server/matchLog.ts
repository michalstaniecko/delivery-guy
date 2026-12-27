import type { DatabaseSync } from 'node:sqlite';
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

export interface MatchEntry {
  id: number;
  mapId: string;
  mode: MatchMode;
  /** Most players at one time. */
  players: number;
  startedAt: number;
  /** When a match that nobody ended counts as interrupted. */
  endsBy: number;
  endedAt: number | null;
  /** Missing when the match goes on, and when the server stopped before its end. */
  outcome: MatchOutcome | null;
}

export interface MatchCounts {
  lastDay: number;
  lastWeek: number;
  total: number;
}

export interface MatchRecord {
  countPlayers(players: number): void;
  end(outcome: MatchOutcome): void;
}

const DAY = 24 * 60 * 60 * 1000;
/** A match without an end this long after its time belongs to a server that was stopped. */
const OVERDUE = 60 * 1000;
const COLUMNS = `id, map_id AS mapId, mode, players, started_at AS startedAt,
  ends_by AS endsBy, ended_at AS endedAt, outcome`;
const IS_LIVE = 'ended_at IS NULL AND ends_by > ?';

/** What the admins see about matches; nothing that tells who played. */
export class MatchLog {
  constructor(
    private readonly database: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  start({ mapId, mode, players, seconds }: NewMatch): MatchRecord {
    const startedAt = this.now();
    const id = keepPlaying(
      () =>
        this.database
          .prepare(
            'INSERT INTO matches (map_id, mode, players, started_at, ends_by) VALUES (?, ?, ?, ?, ?)',
          )
          .run(mapId, mode, players, startedAt, startedAt + seconds * 1000 + OVERDUE)
          .lastInsertRowid,
    );
    if (id === undefined) return { countPlayers: () => {}, end: () => {} };
    return {
      countPlayers: (count) =>
        keepPlaying(() =>
          this.database
            .prepare('UPDATE matches SET players = max(players, ?) WHERE id = ?')
            .run(count, id),
        ),
      end: (outcome) =>
        keepPlaying(() =>
          this.database
            .prepare('UPDATE matches SET ended_at = ?, outcome = ? WHERE id = ?')
            .run(this.now(), outcome, id),
        ),
    };
  }

  live(): MatchEntry[] {
    return this.database
      .prepare(`SELECT ${COLUMNS} FROM matches WHERE ${IS_LIVE} ORDER BY id DESC`)
      .all(this.now()) as unknown as MatchEntry[];
  }

  /** The latest matches that are over, or those before the one with the given id. */
  past(limit: number, beforeId = Number.MAX_SAFE_INTEGER): MatchEntry[] {
    return this.database
      .prepare(
        `SELECT ${COLUMNS} FROM matches WHERE NOT (${IS_LIVE}) AND id < ? ORDER BY id DESC LIMIT ?`,
      )
      .all(this.now(), beforeId, limit) as unknown as MatchEntry[];
  }

  count(): MatchCounts {
    const now = this.now();
    return this.database
      .prepare(
        `SELECT count(*) AS total,
          count(*) FILTER (WHERE started_at > ?) AS lastDay,
          count(*) FILTER (WHERE started_at > ?) AS lastWeek
        FROM matches`,
      )
      .get(now - DAY, now - 7 * DAY) as unknown as MatchCounts;
  }
}

/** A full disk may cost an entry in the log, but never the match itself. */
function keepPlaying<Result>(write: () => Result): Result | undefined {
  try {
    return write();
  } catch (error) {
    console.error('Could not write to the match log', error);
    return undefined;
  }
}
