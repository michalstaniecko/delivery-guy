import { describe, expect, it } from 'vitest';
import { PlayerState } from '../net/roomState';
import { Notices } from './notices';

const room = (changed = {}) => ({ round: 1, mode: 'coop', missedCount: 0, ...changed });
const player = (changed: Partial<PlayerState> = {}) => Object.assign(new PlayerState(), changed);

describe('Notices', () => {
  it('says nothing about what happened before the player came', () => {
    const me = player({ deliveredCount: 3, offenceCount: 2, latestOffence: 'collision' });
    expect(new Notices().current(room({ missedCount: 4 }), me, 0)).toBeUndefined();
  });

  it('praises a delivery for a moment', () => {
    const notices = new Notices();
    notices.current(room(), player(), 0);
    const me = player({ deliveredCount: 1, latestReward: 160, isLatestRewardClean: true });
    const praise = { type: 'delivered', points: 160, isClean: true };
    expect(notices.current(room(), me, 1)).toEqual(praise);
    expect(notices.current(room(), me, 2.5)).toEqual(praise);
    expect(notices.current(room(), me, 3.5)).toBeUndefined();
  });

  it('tells what an offence cost, and warns before the next one', () => {
    const notices = new Notices();
    notices.current(room(), player(), 0);
    const me = player({ offenceCount: 1, latestOffence: 'collision', warning: 'wrongWay' });
    expect(notices.current(room(), me, 1)).toMatchObject({ type: 'offence' });
    expect(notices.current(room(), me, 9)).toEqual({ type: 'warning', offence: 'wrongWay' });
  });

  it('tells about missed orders only where they cost points', () => {
    for (const [mode, type] of [
      ['coop', 'missed'],
      ['race', undefined],
    ]) {
      const notices = new Notices();
      notices.current(room({ mode }), player(), 0);
      expect(notices.current(room({ mode, missedCount: 1 }), player(), 1)?.type).toBe(type);
    }
  });

  it('forgets the previous round', () => {
    const notices = new Notices();
    notices.current(room(), player(), 0);
    notices.current(room(), player({ deliveredCount: 1 }), 1);
    expect(notices.current(room({ round: 2 }), player(), 1.1)).toBeUndefined();
  });
});
