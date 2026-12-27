import { PGlite } from '@electric-sql/pglite';
import { withTables, type Database } from './database';

/** An empty PostgreSQL inside the process of the test. */
export function createTestDatabase(): Database {
  const postgres = new PGlite();
  return withTables({
    query: async <Row>(sql: string, values: readonly unknown[] = []) =>
      (await postgres.query<Row>(sql, [...values])).rows,
  });
}

/** Quicker than another database for every test. */
export async function emptyTables(database: Database): Promise<void> {
  await database.query('TRUNCATE matches, admins, default_admins, sessions');
}
