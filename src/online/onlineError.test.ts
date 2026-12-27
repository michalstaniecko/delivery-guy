import { describe, expect, it } from 'vitest';
import { REFUSALS } from '../net/protocol';
import { OnlineError } from './onlineError';

describe('OnlineError', () => {
  it.each([
    [{ code: 522, message: 'room "482913" not found' }, 'noSuchRoom'],
    [{ code: 522, message: 'room "482913" is locked' }, 'full'],
    [{ code: 524, message: '' }, 'seatGone'],
    [{ code: 429, message: '' }, 'tooManyAttempts'],
    [{ code: REFUSALS.outdated, message: '' }, 'outdated'],
    [{ code: REFUSALS.tooManyRooms, message: '' }, 'serverFull'],
    [new TypeError('Failed to fetch'), 'unreachable'],
  ])('tells what %o means', (error, problem) => {
    expect(OnlineError.from(error).problem).toBe(problem);
  });

  it('keeps a problem that is already known', () => {
    const error = new OnlineError('lost');
    expect(OnlineError.from(error)).toBe(error);
  });
});
