import type { TrafficKindId } from '../traffic/trafficKinds';
import { pickVariant } from '../world/elements';
import paintsFile from './paints.json';
import type { VehicleId } from './vehicles';

/** Colours of each model in the traffic, and the only one of a player's car outside online games. */
const PAINTS: Readonly<Record<VehicleId | TrafficKindId, readonly string[]>> = paintsFile;

/** Depends on nothing but the vehicle, so that everyone in an online game sees the same colour. */
export function trafficPaint(kind: TrafficKindId, id: number): number {
  return toColour(pickVariant(PAINTS[kind], id, 0));
}

export const usualPaint = (vehicle: VehicleId): number => toColour(PAINTS[vehicle][0]!);

const toColour = (hex: string) => parseInt(hex.slice(1), 16);
