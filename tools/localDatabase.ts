import { randomBytes } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { Client } from 'pg';
import { connectToDatabase, type Database } from '../src/server/database';

const MAX_CONNECTIONS = 20;

/** Starts an empty PostgreSQL inside this process, reached over the network like any other. */
export async function startLocalDatabase(): Promise<string> {
  const db = await PGlite.create();
  const server = new PGLiteSocketServer({ db, port: 0, maxConnections: MAX_CONNECTIONS });
  await server.start();
  return `postgres://postgres:postgres@${server.getServerConn()}/postgres?sslmode=disable`;
}

/** An empty database for one test file, on the server from `TEST_DATABASE_URL` if there is one. */
export async function createTestDatabase(): Promise<Database> {
  return connectToDatabase(await createTestDatabaseUrl());
}

export async function createTestDatabaseUrl(): Promise<string> {
  const server = process.env['TEST_DATABASE_URL'];
  return server ? createSchema(server) : startLocalDatabase();
}

/** Quicker than another database for every test. */
export async function emptyTables(database: Database): Promise<void> {
  await database.query('TRUNCATE matches, admins, default_admins, sessions');
}

/** Test files run at the same time, so each gets tables of its own. */
async function createSchema(server: string): Promise<string> {
  const schema = `test_${randomBytes(8).toString('hex')}`;
  const client = new Client(server);
  await client.connect();
  await client.query(`CREATE SCHEMA ${schema}`);
  await client.end();
  const url = new URL(server);
  url.searchParams.set('options', `-c search_path=${schema}`);
  return url.href;
}
