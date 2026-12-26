import { groundSpeed } from '../car/carPhysics';
import type { CarState } from '../car/types';
import type { Place } from './places';

/** World pixels per second; anything slower counts as standing still. */
export const STANDSTILL_SPEED = 40;

/** Loading or unloading in progress, with the share of it already done. */
export interface Service {
  placeId: string;
  progress: number;
}

export type ServedCar = Pick<CarState, 'position' | 'speed' | 'sideSpeed'>;

/** Carries on with the service at the place under the car; `progress` reaches 1 when it is done. */
export function stepService(
  service: Service | undefined,
  { id: placeId }: Place,
  car: ServedCar,
  stepProgress: number,
): Service | undefined {
  const started = service?.placeId === placeId ? service : undefined;
  // Braking a little too long rolls the car back, so moving only pauses the service.
  const isStanding = groundSpeed(car) < STANDSTILL_SPEED;
  return isStanding ? { placeId, progress: (started?.progress ?? 0) + stepProgress } : started;
}
