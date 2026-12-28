import type { ClientMessages } from '../net/protocol';
import type { RoomState } from '../net/roomState';

/** A room as its player sees it, wherever it is: on the game server or on a friend's phone. */
export interface GameRoom {
  readonly state: RoomState;
  readonly roomId: string;
  readonly sessionId: string;
  /** Opens the same seat again after the page was reloaded; undefined where nothing can. */
  readonly reconnectionToken: string | undefined;
  readonly connection: { readonly isOpen: boolean };
  send(type: keyof ClientMessages, message: unknown): void;
  leave(): unknown;
  onStateChange(listener: (state: RoomState) => void): unknown;
  /** The connection broke and is being mended. */
  onDrop(listener: () => void): unknown;
  onReconnect(listener: () => void): unknown;
  /** It is over, whoever wanted it. */
  onLeave(listener: () => void): unknown;
}
