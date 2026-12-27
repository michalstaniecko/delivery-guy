import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** Times are milliseconds since 1970. */
const TABLES = `
  CREATE TABLE IF NOT EXISTS matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    map_id TEXT NOT NULL,
    mode TEXT NOT NULL,
    players INTEGER NOT NULL,
    started_at INTEGER NOT NULL,
    ends_by INTEGER NOT NULL,
    ended_at INTEGER,
    outcome TEXT
  ) STRICT;
  CREATE INDEX IF NOT EXISTS matches_by_start ON matches (started_at);
  CREATE TABLE IF NOT EXISTS admins (
    email TEXT PRIMARY KEY
  ) STRICT;
  CREATE TABLE IF NOT EXISTS default_admins (
    email TEXT PRIMARY KEY
  ) STRICT;
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    email TEXT NOT NULL REFERENCES admins (email) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  ) STRICT;
`;

export const IN_MEMORY = ':memory:';

/** The game does not need the database, so a broken one must not keep players out. */
export function openDatabaseOrTemporary(file: string): DatabaseSync {
  try {
    return openDatabase(file);
  } catch (error) {
    console.error(`Could not open ${file}; matches and admins will be lost on restart`, error);
    return openDatabase(IN_MEMORY);
  }
}

export function openDatabase(file: string): DatabaseSync {
  if (file !== IN_MEMORY) mkdirSync(dirname(file), { recursive: true });
  const database = new DatabaseSync(file);
  // During a deploy the old server finishes its matches while the new one already writes too.
  database.exec(
    'PRAGMA busy_timeout = 1000; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL',
  );
  database.exec(TABLES);
  return database;
}
