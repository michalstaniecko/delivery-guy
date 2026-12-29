import type { VehicleId } from '../core/car/vehicles';
import type { MatchMode, MatchPhase } from '../core/match/matchModes';

/** Raise it with every change that an older version of the game would not understand. */
export const PROTOCOL_VERSION = 5;
export const ROOM_NAME = 'delivery';
export const MAX_NAME_LENGTH = 16;

export type RoomPhase = 'lobby' | MatchPhase;

export interface JoinOptions {
  protocolVersion: number;
  name: string;
  vehicle: VehicleId;
}

export interface CreateOptions extends JoinOptions {
  mapId: string;
  mode: MatchMode;
}

/** Messages from a player to the server, by their type. */
export interface ClientMessages {
  /** Controls during one step, see `encodeInput`. */
  input: { seq: number; bits: number };
  vehicle: VehicleId;
  /** From here on only the host may ask. */
  mode: MatchMode;
  start: null;
  /** Id of the order that the player goes to, or null when they no longer go to any. */
  claim: number | null;
  /** Back from the result to choosing cars. */
  lobby: null;
}

/** Codes of the errors with which the server refuses a player. */
export const REFUSALS = {
  outdated: 4401,
  invalidRequest: 4402,
  tooManyRooms: 4403,
} as const;
