import { describe, expect, it } from 'vitest';
import { progressCues, type Progress } from './progress';

const driving: Progress = {
  parcelsOnBoard: 2,
  deliveredCount: 1,
  offenceCount: 0,
  secondsLeft: 60,
};
const effects = (before: Progress | undefined, change: Partial<Progress>) =>
  progressCues(before, { ...driving, ...change }).map(({ effect }) => effect);

describe('progressCues', () => {
  it.each<[string, Partial<Progress>, string[]]>([
    ['nothing new', { secondsLeft: 59.4 }, []],
    ['parcels loaded', { parcelsOnBoard: 3 }, ['load']],
    ['a parcel delivered', { parcelsOnBoard: 1, deliveredCount: 2 }, ['deliver']],
    ['an offence', { offenceCount: 1 }, ['offence']],
    ['everything delivered', { deliveredCount: 3, ending: 'complete' }, ['shift-complete']],
    ['time out', { secondsLeft: 0, ending: 'over' }, ['shift-over']],
  ])('%s', (_name, change, expected) => {
    expect(effects(driving, change)).toEqual(expected);
  });

  it('counts down the last ten seconds', () => {
    expect(effects({ ...driving, secondsLeft: 11.01 }, { secondsLeft: 10.99 })).toEqual([]);
    expect(effects({ ...driving, secondsLeft: 10.01 }, { secondsLeft: 9.99 })).toEqual(['tick']);
    expect(effects({ ...driving, secondsLeft: 9.99 }, { secondsLeft: 9.97 })).toEqual([]);
  });

  it('counts down to the start of a match', () => {
    const waiting = (secondsUntilStart: number) => ({ ...driving, secondsUntilStart });
    expect(effects(undefined, waiting(3))).toEqual(['tick']);
    expect(effects(waiting(3), waiting(3))).toEqual([]);
    expect(effects(waiting(3), waiting(2))).toEqual(['tick']);
    expect(effects(waiting(1), {})).toEqual(['go']);
  });

  it('stays quiet after the end', () => {
    expect(effects({ ...driving, ending: 'over' }, { ending: 'over' })).toEqual([]);
  });
});
