import { PICKUP, SPORT, VAN, type CarSpec } from './carSpec';

export const VEHICLE_IDS = ['sport', 'pickup', 'van'] as const;
export type VehicleId = (typeof VEHICLE_IDS)[number];

/** A car the player can choose, with what it means for the delivery. */
export interface Vehicle {
  id: VehicleId;
  spec: CarSpec;
  parcelCapacity: number;
}

export const DEFAULT_VEHICLE: VehicleId = 'pickup';

/**
 * Tuned together with the maps so that no car is always the best one: a skilled driver
 * finishes each map in nearly the same time in all three, each along different routes.
 */
export const VEHICLES: Readonly<Record<VehicleId, Vehicle>> = {
  sport: { id: 'sport', spec: SPORT, parcelCapacity: 2 },
  pickup: { id: 'pickup', spec: PICKUP, parcelCapacity: 3 },
  van: { id: 'van', spec: VAN, parcelCapacity: 6 },
};

export function parseVehicleId(value: unknown): VehicleId {
  return VEHICLE_IDS.find((id) => id === value) ?? DEFAULT_VEHICLE;
}
