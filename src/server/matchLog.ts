import type { MatchMode } from '../core/match/matchModes';
import type { Database } from './database';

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
  startedAt: Date;
  /** When a match that nobody ended counts as interrupted. */
  endsBy: Date;
  endedAt: Date | null;
  /** Missing when the match goes on, and when the server stopped before its end. */
  outcome: MatchOutcome | null;
}

export interface MatchCounts {
  lastDay: number;
  lastWeek: number;
  total: number;
}

/** Nobody has to wait for the writing: it keeps its order and never fails. */
export interface MatchRecord {
  countPlayers(players: number): void;
  end(outcome: MatchOutcome): void;
  /** Resolves once everything so far is written, for a server that is about to stop. */
  settled(): Promise<void>;
}

const DAY = 24 * 60 * 60 * 1000;
/** A match without an end this long after its time belongs to a server that was stopped. */
const OVERDUE = 60 * 1000;
const LARGEST_ID = 2 ** 31 - 1;
const COLUMNS = `id, map_id AS "mapId", mode, players, started_at AS "startedAt",
  ends_by AS "endsBy", ended_at AS "endedAt", outcome`;
const IS_LIVE = 'ended_at IS NULL AND ends_by > $1';

/** What the admins see about matches; nothing that tells who played. */
export class MatchLog {
  /** Without a database the matches are played all the same, only nobody writes them down. */
  constructor(
    private readonly database: Database | undefined,
    private readonly now: () => number = Date.now,
  ) {}

  start({ mapId, mode, players, seconds }: NewMatch): MatchRecord {
    const { database } = this;
    if (!database) return { countPlayers: () => {}, end: () => {}, settled: async () => {} };
    const startedAt = this.now();
    const endsBy = new Date(startedAt + seconds * 1000 + OVERDUE);
    let id: number | undefined;
    let written = keepPlaying(async () => {
      const [match] = await database.query<{ id: number }>(
        `INSERT INTO matches (map_id, mode, players, started_at, ends_by)
        VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [mapId, mode, players, new Date(startedAt), endsBy],
      );
      id = match!.id;
    });
    const update = (change: string, ...values: unknown[]) => {
      written = written.then(() =>
        keepPlaying(async () => {
          if (id === undefined) return;
          await database.query(`UPDATE matches SET ${change} WHERE id = $1`, [id, ...values]);
        }),
      );
    };
    return {
      countPlayers: (count) => update('players = greatest(players, $2)', count),
      end: (outcome) => update('ended_at = $2, outcome = $3', new Date(this.now()), outcome),
      settled: () => written,
    };
  }

  async live(): Promise<MatchEntry[]> {
    return this.read(`SELECT ${COLUMNS} FROM matches WHERE ${IS_LIVE} ORDER BY id DESC`, [
      new Date(this.now()),
    ]);
  }

  /** The latest matches that are over, or those before the one with the given id. */
  async past(limit: number, beforeId = LARGEST_ID): Promise<MatchEntry[]> {
    return this.read(
      `SELECT ${COLUMNS} FROM matches WHERE NOT (${IS_LIVE}) AND id < $2
      ORDER BY id DESC LIMIT $3`,
      [new Date(this.now()), Math.min(beforeId, LARGEST_ID), limit],
    );
  }

  async count(): Promise<MatchCounts> {
    const now = this.now();
    const [counts] = await this.read<MatchCounts>(
      `SELECT count(*)::integer AS total,
        (count(*) FILTER (WHERE started_at > $1))::integer AS "lastDay",
        (count(*) FILTER (WHERE started_at > $2))::integer AS "lastWeek"
      FROM matches`,
      [new Date(now - DAY), new Date(now - 7 * DAY)],
    );
    return counts ?? { lastDay: 0, lastWeek: 0, total: 0 };
  }

  private async read<Row = MatchEntry>(sql: string, values: readonly unknown[]): Promise<Row[]> {
    return this.database ? this.database.query<Row>(sql, values) : [];
  }
}

/** A database that is down may cost an entry in the log, but never the match itself. */
async function keepPlaying(write: () => Promise<void>): Promise<void> {
  try {
    await write();
  } catch (error) {
    console.error('Could not write to the match log', error);
  }
}
