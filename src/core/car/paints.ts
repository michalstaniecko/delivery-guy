import type { TrafficKindId } from '../traffic/trafficKinds';
import { pickVariant } from '../world/elements';
import paintsFile from './paints.json';
import type { VehicleId } from './vehicles';

/** Colours that each model is painted in; the first one is the usual one. */
const PAINTS: Readonly<Record<VehicleId | TrafficKindId, readonly string[]>> = paintsFile;

/** Depends on nothing but the vehicle, so that everyone in an online game sees the same colour. */
export function trafficPaint(kind: TrafficKindId, id: number): number {
  return toColour(pickVariant(PAINTS[kind], id, 0));
}

export const usualPaint = (vehicle: VehicleId): number => toColour(PAINTS[vehicle][0]!);

/** Gives a different colour to each player with the same car. Who joined first keeps the usual one. */
export function crewPaints(crew: Iterable<readonly [string, VehicleId]>): Map<string, number> {
  const counts = new Map<VehicleId, number>();
  const paints = new Map<string, number>();
  for (const [playerId, vehicle] of crew) {
    const count = counts.get(vehicle) ?? 0;
    const colours = PAINTS[vehicle];
    paints.set(playerId, toColour(colours[count % colours.length]!));
    counts.set(vehicle, count + 1);
  }
  return paints;
}

const toColour = (hex: string) => parseInt(hex.slice(1), 16);
