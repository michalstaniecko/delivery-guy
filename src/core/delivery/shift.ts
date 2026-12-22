import { groundSpeed } from '../car/carPhysics';
import type { CarState } from '../car/types';
import { isInPlace, type Place, type Places } from './places';

export const SHIFT_RULES = {
  /** How long the car must stand on a place, in total, to load or hand over parcels. */
  serviceSeconds: 0.7,
  /** World pixels per second; anything slower counts as standing still. */
  standstillSpeed: 40,
} as const;

/** Time goals of a map, as each map takes a different time to drive around. */
export interface ShiftGoals {
  durationSeconds: number;
  /** Delivering everything within this time earns the third star. */
  threeStarSeconds: number;
}

/** `ready` waits for the first press of the throttle, so reading the rules costs no time. */
export type ShiftPhase = 'ready' | 'driving' | 'finished';

/** One delivery shift: every address waits for one parcel, and any parcel fits any address. */
export interface ShiftState {
  phase: ShiftPhase;
  secondsLeft: number;
  /** Most parcels the car can carry at once. */
  parcelCapacity: number;
  parcelsOnBoard: number;
  deliveredIds: readonly string[];
  /** Loading or unloading in progress, with the share of it already done. */
  service?: { placeId: string; progress: number } | undefined;
}

type ServedCar = Pick<CarState, 'position' | 'speed' | 'sideSpeed'>;

export function createShift(
  { deliveries }: Places,
  { durationSeconds }: ShiftGoals,
  parcelCapacity: number,
): ShiftState {
  return {
    phase: 'ready',
    secondsLeft: durationSeconds,
    parcelCapacity,
    parcelsOnBoard: Math.min(parcelCapacity, deliveries.length),
    deliveredIds: [],
  };
}

export function startShift(shift: ShiftState): ShiftState {
  return shift.phase === 'ready' ? { ...shift, phase: 'driving' } : shift;
}

export function stepShift(
  shift: ShiftState,
  car: ServedCar,
  places: Places,
  dt: number,
  serviceSeconds: number = SHIFT_RULES.serviceSeconds,
): ShiftState {
  if (shift.phase !== 'driving') return shift;
  const secondsLeft = Math.max(0, shift.secondsLeft - dt);
  const served = serve({ ...shift, secondsLeft }, car, places, dt / serviceSeconds);
  const isOver = secondsLeft === 0 || served.deliveredIds.length === places.deliveries.length;
  return isOver ? { ...served, phase: 'finished', service: undefined } : served;
}

/** Places the player is led to: always the depot, and open addresses while there are parcels to hand over. */
export function currentTargets(shift: ShiftState, places: Places): readonly Place[] {
  return shift.phase === 'finished' ? [] : [places.depot, ...servableAddresses(shift, places)];
}

/** Whether stopping at the depot now would put more parcels in the car. */
export function canLoadParcels(shift: ShiftState, places: Places): boolean {
  return shift.parcelsOnBoard < shift.parcelCapacity && parcelsInDepot(shift, places) > 0;
}

export function parcelsInDepot(shift: ShiftState, { deliveries }: Places): number {
  return deliveries.length - shift.deliveredIds.length - shift.parcelsOnBoard;
}

function serve(
  shift: ShiftState,
  car: ServedCar,
  places: Places,
  stepProgress: number,
): ShiftState {
  const place = servablePlaces(shift, places).find((candidate) =>
    isInPlace(car.position, candidate),
  );
  if (!place) return { ...shift, service: undefined };

  const started = shift.service?.placeId === place.id ? shift.service : undefined;
  // Braking a little too long rolls the car back, so moving only pauses the service.
  const isStanding = groundSpeed(car) < SHIFT_RULES.standstillSpeed;
  if (!isStanding) return { ...shift, service: started };

  const progress = (started?.progress ?? 0) + stepProgress;
  if (progress < 1) return { ...shift, service: { placeId: place.id, progress } };
  return place === places.depot ? loadParcels(shift, places) : deliverParcel(shift, place);
}

function servablePlaces(shift: ShiftState, places: Places): readonly Place[] {
  const addresses = servableAddresses(shift, places);
  return canLoadParcels(shift, places) ? [places.depot, ...addresses] : addresses;
}

function servableAddresses(shift: ShiftState, { deliveries }: Places): readonly Place[] {
  if (shift.parcelsOnBoard === 0) return [];
  return deliveries.filter(({ id }) => !shift.deliveredIds.includes(id));
}

function loadParcels(shift: ShiftState, places: Places): ShiftState {
  const freeSpace = shift.parcelCapacity - shift.parcelsOnBoard;
  const loaded = Math.min(freeSpace, parcelsInDepot(shift, places));
  return { ...shift, parcelsOnBoard: shift.parcelsOnBoard + loaded, service: undefined };
}

function deliverParcel(shift: ShiftState, { id }: Place): ShiftState {
  return {
    ...shift,
    parcelsOnBoard: shift.parcelsOnBoard - 1,
    deliveredIds: [...shift.deliveredIds, id],
    service: undefined,
  };
}

/** Fails on goals that cannot be met or make no sense, to catch mistakes in a map file. */
export function parseShiftGoals({ durationSeconds, threeStarSeconds }: ShiftGoals): ShiftGoals {
  if (!(threeStarSeconds > 0 && threeStarSeconds <= durationSeconds)) {
    throw new Error('A shift needs 0 < threeStarSeconds <= durationSeconds');
  }
  return { durationSeconds, threeStarSeconds };
}
