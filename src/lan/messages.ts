import type { JoinOptions } from '../net/protocol';
import type { OnlineProblem } from '../online/onlineError';

/** What phones tell each other, as JSON; raise `PROTOCOL_VERSION` with every change. */

export type GuestMessage =
  /** The first one; `token` takes the seat again that the guest had before. */
  | { type: 'hello'; player: JoinOptions; token?: string | undefined }
  | { type: 'tell'; about: string; message: unknown }
  /** Shows that the guest is still there while there is nothing else to say. */
  | { type: 'ping' }
  | { type: 'bye' };

export type HostMessage =
  | { type: 'welcome'; id: string; token: string; state: string }
  | { type: 'refused'; problem: Extract<OnlineProblem, 'outdated' | 'full' | 'seatGone'> }
  /** Changes in the state since the last message. */
  | { type: 'patch'; patch: string }
  /** The host has closed the room. */
  | { type: 'bye' };

export const LAN_RULES = {
  /** How often the guest shows that it is there; the host sends the city all the time. */
  pingSeconds: 1,
  /** After such a silence the connection counts as broken, which Wi-Fi itself may never tell. */
  silenceSeconds: 5,
  retrySeconds: 1,
} as const;

/** Undefined when it is not a message at all, as anyone in the network can send anything. */
export function readMessage<Message extends { type: string }>(text: string): Message | undefined {
  try {
    const message: unknown = JSON.parse(text);
    return typeof message === 'object' && message !== null && 'type' in message
      ? (message as Message)
      : undefined;
  } catch {
    return undefined;
  }
}

const CHUNK = 0x8000;

export function encodeBytes(bytes: Uint8Array): string {
  let binary = '';
  // All at once would be more arguments than a function takes.
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

export function decodeBytes(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
}
