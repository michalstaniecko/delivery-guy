import { SCORE_RULES } from '../core/delivery/score';
import { MATCH_SCORE_RULES } from '../core/match/matchScore';
import { OFFENCES, type Offence } from '../core/roadRules/drivingRecord';
import type { PlayerState, RoomState } from '../net/roomState';

export type Notice =
  | { type: 'delivered'; points: number; isClean: boolean }
  | { type: 'offence'; offence: Offence; penalty: number }
  | { type: 'missed'; penalty: number }
  | { type: 'warning'; offence: Offence };

const SHOWN_SECONDS = 2;

type Counters = Pick<PlayerState, 'deliveredCount' | 'offenceCount'> & { missedCount: number };

/** Tells the player what has just earned or cost points, by what changed in the room. */
export class Notices {
  private before: Counters | undefined;
  private round: number | undefined;
  private shown: { notice: Notice; until: number } | undefined;

  current(
    { round, mode, missedCount }: Pick<RoomState, 'round' | 'mode' | 'missedCount'>,
    me: PlayerState,
    nowSeconds: number,
  ): Notice | undefined {
    const { before } = this;
    const isNewRound = round !== this.round;
    this.round = round;
    this.before = {
      missedCount,
      deliveredCount: me.deliveredCount,
      offenceCount: me.offenceCount,
    };
    if (isNewRound) this.shown = undefined;
    const news = before && !isNewRound && whatHappened(before, this.before, me, mode);
    if (news) this.shown = { notice: news, until: nowSeconds + SHOWN_SECONDS };
    if (this.shown && nowSeconds < this.shown.until) return this.shown.notice;
    const offence = parseOffence(me.warning);
    return offence && { type: 'warning', offence };
  }
}

function whatHappened(
  before: Counters,
  now: Counters,
  me: PlayerState,
  mode: string,
): Notice | undefined {
  if (now.deliveredCount > before.deliveredCount) {
    return { type: 'delivered', points: me.latestReward, isClean: me.isLatestRewardClean };
  }
  const offence = parseOffence(me.latestOffence);
  if (now.offenceCount > before.offenceCount && offence) {
    return { type: 'offence', offence, penalty: SCORE_RULES.penalties[offence] };
  }
  // In a race an order that nobody took costs nobody anything.
  if (now.missedCount > before.missedCount && mode === 'coop') {
    return { type: 'missed', penalty: MATCH_SCORE_RULES.missedOrderPenalty };
  }
  return undefined;
}

function parseOffence(value: string): Offence | undefined {
  return OFFENCES.find((offence) => offence === value);
}
