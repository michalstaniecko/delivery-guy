import { Client, type Room } from '@colyseus/sdk';
import {
  PROTOCOL_VERSION,
  ROOM_NAME,
  type ClientMessages,
  type CreateOptions,
  type JoinOptions,
} from '../net/protocol';
import type { RoomState } from '../net/roomState';
import { findGameServer } from './gameServer';
import { OnlineError } from './onlineError';

export type OnlineRoom = Room<unknown, RoomState>;

type NewPlayer = Omit<JoinOptions, 'protocolVersion'>;
type NewRoom = Omit<CreateOptions, 'protocolVersion'>;

export const createRoom = (options: NewRoom): Promise<OnlineRoom> =>
  enter((client) =>
    client.create<RoomState>(ROOM_NAME, { ...options, protocolVersion: PROTOCOL_VERSION }),
  );

export const joinRoom = (code: string, options: NewPlayer): Promise<OnlineRoom> =>
  enter((client) =>
    client.joinById<RoomState>(code, { ...options, protocolVersion: PROTOCOL_VERSION }),
  );

/** Takes the seat again that the player had before the page was reloaded. */
export const returnToRoom = (reconnectionToken: string): Promise<OnlineRoom> =>
  enter((client) => client.reconnect<RoomState>(reconnectionToken));

export function tell<Type extends keyof ClientMessages>(
  room: OnlineRoom,
  type: Type,
  message: ClientMessages[Type],
): void {
  // The library would keep the message for later, when it no longer makes sense.
  if (room.connection.isOpen) room.send(type, message);
}

async function enter(ask: (client: Client) => Promise<OnlineRoom>): Promise<OnlineRoom> {
  try {
    const address = await findGameServer();
    if (!address) throw new OnlineError('unavailable');
    const room = await ask(new Client(address));
    // By default a connection that breaks within the first seconds is given up.
    room.reconnection.minUptime = 0;
    await firstState(room);
    return room;
  } catch (error) {
    throw OnlineError.from(error);
  }
}

/** The lobby cannot be drawn before the server has told who is in the room. */
function firstState(room: OnlineRoom): Promise<void> {
  return new Promise((resolve, reject) => {
    if (room.state.players?.has(room.sessionId)) resolve();
    room.onStateChange.once(() => resolve());
    room.onLeave.once(() => reject(new OnlineError('lost')));
  });
}
