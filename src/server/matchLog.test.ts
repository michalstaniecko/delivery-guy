import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IN_MEMORY, openDatabase } from './database';
import { MatchLog } from './matchLog';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MATCH = { mapId: 'zakole', mode: 'coop', players: 2, seconds: 180 } as const;

let now: number;
let log: MatchLog;

beforeEach(() => {
  now = 1_800_000_000_000;
  log = new MatchLog(openDatabase(IN_MEMORY), () => now);
});

describe('the match log', () => {
  it('moves a match from the live ones to the past ones when it ends', () => {
    const record = log.start(MATCH);
    expect(log.live()).toMatchObject([{ mapId: 'zakole', mode: 'coop', players: 2 }]);
    expect(log.past(10)).toEqual([]);
    now += 3 * MINUTE;
    record.end('finished');
    expect(log.live()).toEqual([]);
    expect(log.past(10)).toMatchObject([{ outcome: 'finished', endedAt: now }]);
  });

  it('remembers the most players that were in the match at one time', () => {
    const record = log.start(MATCH);
    record.countPlayers(3);
    record.countPlayers(2);
    expect(log.live()[0]!.players).toBe(3);
  });

  it('does not show a match as live forever after the server was killed', () => {
    log.start(MATCH);
    now += 5 * MINUTE;
    expect(log.live()).toEqual([]);
    expect(log.past(10)).toMatchObject([{ outcome: null, endedAt: null }]);
  });

  it('gives past matches in parts, the latest first', () => {
    for (let i = 0; i < 3; i++) log.start(MATCH).end('abandoned');
    const [latest, middle] = log.past(2);
    expect(latest!.id).toBeGreaterThan(middle!.id);
    expect(log.past(2, middle!.id)).toHaveLength(1);
  });

  it('counts matches of the last day, of the week and all of them', () => {
    log.start(MATCH);
    now += 3 * DAY;
    log.start(MATCH);
    expect(log.count()).toEqual({ lastDay: 1, lastWeek: 2, total: 2 });
    now += 5 * DAY;
    expect(log.count()).toEqual({ lastDay: 0, lastWeek: 1, total: 2 });
  });

  it('lets the match go on when it cannot be written down', () => {
    const complaint = vi.spyOn(console, 'error').mockImplementation(() => {});
    const database = openDatabase(IN_MEMORY);
    const brokenLog = new MatchLog(database);
    database.close();
    expect(() => brokenLog.start(MATCH).end('finished')).not.toThrow();
    expect(complaint).toHaveBeenCalled();
    complaint.mockRestore();
  });
});
