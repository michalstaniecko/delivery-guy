import { tmpdir } from 'node:os';
import { expect, it, vi } from 'vitest';
import { openDatabaseOrTemporary } from './database';

it('lets the game start without its database file', () => {
  const complaint = vi.spyOn(console, 'error').mockImplementation(() => {});
  const database = openDatabaseOrTemporary(tmpdir());
  expect(database.prepare('SELECT * FROM matches').all()).toEqual([]);
  expect(complaint).toHaveBeenCalled();
  complaint.mockRestore();
});
