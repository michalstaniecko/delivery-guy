import type { RoomState } from '../net/roomState';
import type { GameRoom } from '../online/gameRoom';
import { Listeners } from './listeners';

/** What a room on this phone and a room on a friend's phone have in common. */
export abstract class LanRoom implements GameRoom {
  abstract readonly state: RoomState;
  abstract readonly sessionId: string;
  abstract readonly connection: { readonly isOpen: boolean };
  /** Nobody joins with a code here. */
  readonly roomId = '';
  readonly reconnectionToken = undefined;
  protected readonly stateChanged = new Listeners<RoomState>();
  protected readonly dropped = new Listeners();
  protected readonly reconnected = new Listeners();
  protected readonly left = new Listeners();

  abstract send(type: string, message: unknown): void;
  abstract leave(): Promise<void>;

  onStateChange(listener: (state: RoomState) => void): void {
    this.stateChanged.add(listener);
  }

  onDrop(listener: () => void): void {
    this.dropped.add(listener);
  }

  onReconnect(listener: () => void): void {
    this.reconnected.add(listener);
  }

  onLeave(listener: () => void): void {
    this.left.add(listener);
  }
}
