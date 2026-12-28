import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NewMatch } from '../net/matchRecord';
import { MatchLog } from './matchLog';
import { createTestDatabase, emptyTables } from '../../tools/localDatabase';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MATCH: NewMatch = { mapId: 'zakole', mode: 'coop', players: 2, seconds: 180 };

const database = await createTestDatabase();
let now: number;
let log: MatchLog;

/** Plays a whole match. */
const playMatch = async (playedLog = log) => {
  const record = playedLog.start(MATCH);
  record.end('abandoned');
  await record.settled();
};

/** A match whose start is certainly in the database. */
const startMatch = async () => {
  const record = log.start(MATCH);
  await record.settled();
  return record;
};

beforeEach(async () => {
  await emptyTables(database);
  now = 1_800_000_000_000;
  log = new MatchLog(database, () => now);
});

describe('the match log', () => {
  it('moves a match from the live ones to the past ones when it ends', async () => {
    const record = await startMatch();
    expect(await log.live()).toMatchObject([{ mapId: 'zakole', mode: 'coop', players: 2 }]);
    expect(await log.past(10)).toEqual([]);
    now += 3 * MINUTE;
    record.end('finished');
    await record.settled();
    expect(await log.live()).toEqual([]);
    expect(await log.past(10)).toMatchObject([{ outcome: 'finished', endedAt: new Date(now) }]);
  });

  it('keeps the order of what happens before the database answers', async () => {
    await playMatch();
    expect(await log.past(10)).toMatchObject([{ outcome: 'abandoned' }]);
  });

  it('remembers the most players that were in the match at one time', async () => {
    const record = log.start(MATCH);
    record.countPlayers(3);
    record.countPlayers(2);
    await record.settled();
    expect(await log.live()).toMatchObject([{ players: 3 }]);
  });

  it('does not show a match as live forever after the server was killed', async () => {
    await startMatch();
    now += 5 * MINUTE;
    expect(await log.live()).toEqual([]);
    expect(await log.past(10)).toMatchObject([{ outcome: null, endedAt: null }]);
  });

  it('gives past matches in parts, the latest first', async () => {
    for (let i = 0; i < 3; i++) await playMatch();
    const [latest, middle] = await log.past(2);
    expect(latest!.id).toBeGreaterThan(middle!.id);
    expect(await log.past(2, middle!.id)).toHaveLength(1);
    expect(await log.past(5, Number.MAX_SAFE_INTEGER)).toHaveLength(3);
  });

  it('counts matches of the last day, of the week and all of them', async () => {
    await startMatch();
    now += 3 * DAY;
    await startMatch();
    expect(await log.count()).toEqual({ lastDay: 1, lastWeek: 2, total: 2 });
    now += 5 * DAY;
    expect(await log.count()).toEqual({ lastDay: 0, lastWeek: 1, total: 2 });
  });

  it('lets the match go on when it cannot be written down', async () => {
    const complaint = vi.spyOn(console, 'error').mockImplementation(() => {});
    const query = () => Promise.reject(new Error('down'));
    await playMatch(new MatchLog({ query }));
    expect(complaint).toHaveBeenCalled();
    complaint.mockRestore();
    await playMatch(new MatchLog(undefined));
  });
});
