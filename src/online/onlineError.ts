import { isInApp } from '../lan/lanPlugin';
import { texts } from '../i18n/current';
import type { Texts } from '../i18n/texts/pl';
import { REFUSALS } from '../net/protocol';

export type OnlineProblem = keyof Texts['onlineProblems'];

const NOT_FOUND = 522;
const SEAT_EXPIRED = 524;
const TOO_MANY_REQUESTS = 429;

/** Something that keeps the player from playing online, with words to tell them. */
export class OnlineError extends Error {
  constructor(readonly problem: OnlineProblem) {
    super(texts().onlineProblems[problem]);
  }

  static from(error: unknown): OnlineError {
    return error instanceof OnlineError ? error : new OnlineError(problemOf(error));
  }
}

function problemOf(error: unknown): OnlineProblem {
  const { code, message = '' } = error as { code?: unknown; message?: string };
  switch (code) {
    case REFUSALS.outdated:
      return isInApp() ? 'outdatedApp' : 'outdated';
    case REFUSALS.tooManyRooms:
      return 'serverFull';
    case TOO_MANY_REQUESTS:
      return 'tooManyAttempts';
    case NOT_FOUND:
      return message.includes('locked') ? 'full' : 'noSuchRoom';
    case SEAT_EXPIRED:
      return 'seatGone';
    default:
      return 'unreachable';
  }
}
