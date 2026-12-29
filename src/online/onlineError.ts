import { isInApp } from '../lan/lanPlugin';
import { REFUSALS } from '../net/protocol';

const MESSAGES = {
  unavailable: 'Gra online jest teraz niedostępna.',
  unreachable: 'Nie udało się połączyć z serwerem gry. Sprawdź internet i spróbuj ponownie.',
  misconfigured: 'Ta strona ma ustawiony zły adres serwera gry (GAME_SERVER_URL).',
  noSuchRoom: 'Nie ma pokoju z takim kodem. Sprawdź cyfry albo poproś o nowy kod.',
  seatGone: 'Twoje miejsce w pokoju przepadło, ale możesz dołączyć jeszcze raz.',
  full: 'W tym pokoju nie ma już miejsca.',
  outdated: 'Jest nowsza wersja gry. Odśwież stronę i spróbuj ponownie.',
  outdatedApp: 'Ta wersja aplikacji nie pasuje do serwera gry. Zaktualizuj ją i spróbuj ponownie.',
  serverFull: 'Serwer ma teraz komplet pokoi. Spróbuj za kilka minut.',
  tooManyAttempts: 'Za dużo prób. Odczekaj minutę i spróbuj ponownie.',
  hostUnreachable:
    'Nie udało się połączyć z telefonem gospodarza. Sprawdź, czy oba telefony są w tej samej sieci.',
  cannotHost: 'Ten telefon nie może teraz zostać gospodarzem. Spróbuj ponownie za chwilę.',
  lost: 'Połączenie z pokojem zostało zerwane.',
} as const;

export type OnlineProblem = keyof typeof MESSAGES;

const NOT_FOUND = 522;
const SEAT_EXPIRED = 524;
const TOO_MANY_REQUESTS = 429;

/** Something that keeps the player from playing online, with words to tell them. */
export class OnlineError extends Error {
  constructor(readonly problem: OnlineProblem) {
    super(MESSAGES[problem]);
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
