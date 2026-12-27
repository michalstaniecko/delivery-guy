import { expect, it } from 'vitest';
import { withTables, type Database } from './database';

it('creates the tables once the database can be reached, before the first query', async () => {
  const done: string[] = [];
  let isUp = false;
  const query: Database['query'] = async (sql) => {
    if (!isUp) throw new Error('down');
    done.push(sql);
    return [];
  };
  const database = withTables({ query });
  await expect(database.query('SELECT 1')).rejects.toThrow('down');
  isUp = true;
  await Promise.all([database.query('SELECT 1'), database.query('SELECT 2')]);
  expect(done[0]).toContain('CREATE TABLE IF NOT EXISTS matches');
  expect(done.filter((sql) => sql.startsWith('CREATE TABLE'))).toHaveLength(4);
  expect(done.slice(-2)).toEqual(['SELECT 1', 'SELECT 2']);
});
