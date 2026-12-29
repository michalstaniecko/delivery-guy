import { VEHICLE_IDS, type VehicleId } from '../core/car/vehicles';
import { parseMatchMode, type MatchMode } from '../core/match/matchModes';
import type { InputFrame } from '../core/netplay/inputQueue';
import { decodeInput } from '../core/netplay/inputCodec';
import { MAX_NAME_LENGTH, PROTOCOL_VERSION } from './protocol';

/** Everything a player's game sends is checked here, as anyone can send anything. */

export function isCurrentVersion(options: unknown): boolean {
  return fieldOf(options, 'protocolVersion') === PROTOCOL_VERSION;
}

export function readName(options: unknown): string {
  const name = fieldOf(options, 'name');
  if (typeof name !== 'string') return '';
  return name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH);
}

export function readVehicle(value: unknown): VehicleId | undefined {
  return VEHICLE_IDS.find((id) => id === value);
}

export function readMode(value: unknown): MatchMode | undefined {
  return parseMatchMode(value);
}

export function readInputFrame(message: unknown): InputFrame | undefined {
  const seq = fieldOf(message, 'seq');
  const bits = fieldOf(message, 'bits');
  if (!isCount(seq) || !isCount(bits)) return undefined;
  return { seq, input: decodeInput(bits) };
}

/** Null calls the claim off; undefined means that the message makes no sense. */
export function readClaim(message: unknown): number | null | undefined {
  return message === null || isCount(message) ? message : undefined;
}

export function fieldOf(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 2 ** 32;
}
