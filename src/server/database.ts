import { Pool } from 'pg';

/** What the server needs from PostgreSQL, so that tests can run one without a server. */
export interface Database {
  query<Row>(sql: string, values?: readonly unknown[]): Promise<Row[]>;
}

const TIMEOUT_MS = 10_000;
const MAX_CONNECTIONS = 5;

/** Each of them may run again on a database that already has the tables. */
const TABLES = [
  `CREATE TABLE IF NOT EXISTS matches (
    id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    map_id text NOT NULL,
    mode text NOT NULL,
    players integer NOT NULL,
    started_at timestamptz NOT NULL,
    ends_by timestamptz NOT NULL,
    ended_at timestamptz,
    outcome text
  )`,
  'CREATE INDEX IF NOT EXISTS matches_by_start ON matches (started_at)',
  'CREATE TABLE IF NOT EXISTS admins (email text PRIMARY KEY)',
  'CREATE TABLE IF NOT EXISTS default_admins (email text PRIMARY KEY)',
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash text PRIMARY KEY,
    email text NOT NULL REFERENCES admins (email) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
  )`,
];

export function connectToDatabase(url: string): Database {
  const pool = new Pool({
    connectionString: url,
    max: MAX_CONNECTIONS,
    connectionTimeoutMillis: TIMEOUT_MS,
    query_timeout: TIMEOUT_MS,
  });
  // Without a listener, a restart of the database would stop the server together with its matches.
  pool.on('error', (error) => console.error('Lost a connection to the database', error));
  return withTables({
    query: async <Row>(sql: string, values: readonly unknown[] = []) =>
      (await pool.query(sql, [...values])).rows as Row[],
  });
}

/** Creates the tables before the first query, whenever the database can finally be reached. */
export function withTables(database: Database): Database {
  const createTables = untilItWorks(async () => {
    for (const sql of TABLES) await database.query(sql);
  });
  return {
    query: async (sql, values) => {
      await createTables();
      return database.query(sql, values);
    },
  };
}

/** Does the work once; after a failure the next call tries again. */
export function untilItWorks(work: () => Promise<void>): () => Promise<void> {
  let done: Promise<void> | undefined;
  return () => {
    done ??= work().catch((error: unknown) => {
      done = undefined;
      throw error;
    });
    return done;
  };
}
