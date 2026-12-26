import { cue, type Cue, type Effect } from './sounds';

/** What the player has achieved so far, in a shift or in an online match. */
export interface Progress {
  /** How it went; undefined while it goes on. */
  ending?: 'complete' | 'over' | undefined;
  parcelsOnBoard: number;
  deliveredCount: number;
  offenceCount: number;
  secondsLeft: number;
  /** Until everyone may drive; undefined when they already may. */
  secondsUntilStart?: number | undefined;
}

const LAST_SECONDS = 10;

/** Tells the player what has just changed; `before` is undefined at the very beginning. */
export function progressCues(before: Progress | undefined, now: Progress): Cue[] {
  const { secondsUntilStart } = now;
  if (secondsUntilStart !== undefined) {
    return secondsUntilStart === before?.secondsUntilStart ? [] : [cue('tick')];
  }
  if (!before || before.ending) return [];
  if (now.ending) return [cue(now.ending === 'complete' ? 'shift-complete' : 'shift-over')];

  const effects: Effect[] = [];
  if (before.secondsUntilStart !== undefined) effects.push('go');
  if (now.deliveredCount > before.deliveredCount) effects.push('deliver');
  else if (now.parcelsOnBoard > before.parcelsOnBoard) effects.push('load');
  if (now.offenceCount > before.offenceCount) effects.push('offence');
  const seconds = Math.ceil(now.secondsLeft);
  if (seconds <= LAST_SECONDS && seconds < Math.ceil(before.secondsLeft)) effects.push('tick');
  return effects.map((effect) => cue(effect));
}
