import type { CarState } from '../../core/car/types';
import type { StreetProp } from '../../core/props/streetProps';
import type { RoomState } from '../../net/roomState';

/** View of an online game for Playwright tests (`window.__DG_ONLINE__`). */
export interface OnlineTestHook {
  /** As they are drawn, by the id of the player. */
  getCars(): ReadonlyMap<string, CarState>;
  getRoom(): RoomState | undefined;
  getMyId(): string | undefined;
  getProps(): readonly StreetProp[];
}

declare global {
  interface Window {
    __DG_ONLINE__?: OnlineTestHook;
  }
}

export function exposeOnlineTestHook(hook: OnlineTestHook): void {
  window.__DG_ONLINE__ = hook;
}
