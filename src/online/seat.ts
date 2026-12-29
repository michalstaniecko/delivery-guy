/** Keeps the game's first name, so that players in a match can still return to it. */
const SEAT_KEY = 'delivery-guy:seat';
const CODE_PARAMETER = 'pokoj';

/** The player's place in a room, kept for the tab, so that reloading the page does not lose it. */
export interface Seat {
  code: string;
  /** Proves to the server whose place it is. */
  token: string;
}

export function rememberSeat(reconnectionToken: string): void {
  try {
    sessionStorage.setItem(SEAT_KEY, reconnectionToken);
  } catch {
    // The game goes on where the browser stores nothing, only a reload loses the seat.
  }
}

export function forgetSeat(): void {
  try {
    sessionStorage.removeItem(SEAT_KEY);
  } catch {
    // Nothing was stored either.
  }
}

export function rememberedSeat(): Seat | undefined {
  try {
    const token = sessionStorage.getItem(SEAT_KEY);
    return token ? { code: token.split(':')[0]!, token } : undefined;
  } catch {
    return undefined;
  }
}

/** Link that opens the room, for friends to follow or scan. */
export function linkToRoom(code: string, page: string): string {
  const link = new URL(page);
  link.search = new URLSearchParams({ [CODE_PARAMETER]: code }).toString();
  link.hash = '';
  return link.href;
}

/** Digits from the link that the player followed, as they are. */
export function codeInAddress(): string | undefined {
  return new URLSearchParams(location.search).get(CODE_PARAMETER) ?? undefined;
}

/** Keeps the page's address in line with the room, so that copying it invites friends too. */
export function showCodeInAddress(code: string | undefined): void {
  const address = new URL(location.href);
  if (code) address.searchParams.set(CODE_PARAMETER, code);
  else address.searchParams.delete(CODE_PARAMETER);
  history.replaceState(null, '', address);
}
