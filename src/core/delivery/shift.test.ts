import { describe, expect, it } from 'vitest';
import { tileCenterToWorld } from '../iso';
import type { Place, Places } from './places';
import {
  canLoadParcels,
  createShift,
  currentTargets,
  parcelsInDepot,
  parseShiftGoals,
  SHIFT_RULES,
  startShift,
  stepShift,
  type ShiftState,
} from './shift';

const FRAME = 1 / 60;
const GOALS = { durationSeconds: 180, threeStarSeconds: 105 };
const place = (id: string, col: number): Place => ({ id, name: id, col, row: 0, cols: 2, rows: 2 });
const depot = place('M', 0);
const deliveries = ['A', 'B', 'C', 'D', 'E', 'F'].map((id, i) => place(id, 10 * (i + 1)));
const places: Places = { depot, deliveries };
const OPEN_ROAD = tileCenterToWorld({ col: 5, row: 0 });

const parkedAt = ({ col, row }: Place) => ({
  position: tileCenterToWorld({ col, row }),
  speed: 0,
  sideSpeed: 0,
});

function wait(
  shift: ShiftState,
  car: Parameters<typeof stepShift>[1],
  seconds: number,
): ShiftState {
  let state = shift;
  for (let t = 0; t < seconds; t += FRAME) state = stepShift(state, car, places, FRAME);
  return state;
}

const SERVICE = SHIFT_RULES.serviceSeconds + 2 * FRAME;
const visit = (shift: ShiftState, target: Place) => wait(shift, parkedAt(target), SERVICE);
const newShift = (parcelCapacity = 3) => createShift(places, GOALS, parcelCapacity);
const started = () => startShift(newShift());

describe('delivery shift', () => {
  it('keeps the clock still until the player starts', () => {
    const shift = wait(newShift(), parkedAt(deliveries[0]!), 5);
    expect(shift).toEqual(newShift());
  });

  it('starts with a full car and the rest of the parcels in the depot', () => {
    expect(started().parcelsOnBoard).toBe(3);
    expect(parcelsInDepot(started(), places)).toBe(3);
  });

  it('delivers after standing on an address for the service time, not sooner', () => {
    const [first] = deliveries as [Place];
    const waiting = wait(started(), parkedAt(first), SHIFT_RULES.serviceSeconds / 2);
    expect(waiting.deliveredIds).toEqual([]);
    expect(waiting.service?.placeId).toBe('A');
    const delivered = visit(started(), first);
    expect(delivered.deliveredIds).toEqual(['A']);
    expect(delivered.parcelsOnBoard).toBe(2);
  });

  it('does not deliver while driving through, and forgets an interrupted stop', () => {
    const address = parkedAt(deliveries[0]!);
    expect(wait(started(), { ...address, speed: 200 }, 3).deliveredIds).toEqual([]);
    expect(wait(started(), { ...address, sideSpeed: 200 }, 3).deliveredIds).toEqual([]);
    const interrupted = wait(started(), address, SHIFT_RULES.serviceSeconds * 0.8);
    const left = wait(interrupted, { position: OPEN_ROAD, speed: 0, sideSpeed: 0 }, FRAME);
    const back = wait(left, address, SHIFT_RULES.serviceSeconds * 0.8);
    expect(back.deliveredIds).toEqual([]);
  });

  it('pauses the service while the car moves within the address', () => {
    const address = parkedAt(deliveries[0]!);
    const half = wait(started(), address, SHIFT_RULES.serviceSeconds * 0.6);
    const rolling = wait(half, { ...address, speed: -100 }, 1);
    expect(rolling.service).toEqual(half.service);
    expect(wait(rolling, address, SHIFT_RULES.serviceSeconds * 0.6).deliveredIds).toEqual(['A']);
  });

  it('serves each address once', () => {
    const twice = visit(visit(started(), deliveries[0]!), deliveries[0]!);
    expect(twice.deliveredIds).toEqual(['A']);
    expect(twice.parcelsOnBoard).toBe(2);
  });

  it('sends an empty car to the depot, which refills it', () => {
    const empty = deliveries.slice(0, 3).reduce(visit, started());
    expect(empty.parcelsOnBoard).toBe(0);
    expect(currentTargets(empty, places)).toEqual([depot]);
    expect(visit(empty, deliveries[3]!).deliveredIds).toHaveLength(3);

    const refilled = visit(empty, depot);
    expect(refilled.parcelsOnBoard).toBe(3);
    expect(parcelsInDepot(refilled, places)).toBe(0);
    expect(currentTargets(refilled, places)).toEqual([depot, ...deliveries.slice(3)]);
  });

  it('tops up a partly empty car', () => {
    const toppedUp = visit(visit(started(), deliveries[0]!), depot);
    expect(toppedUp.parcelsOnBoard).toBe(3);
    expect(parcelsInDepot(toppedUp, places)).toBe(2);
  });

  it('leads to the depot all the time, until the shift is over', () => {
    const route = [...deliveries.slice(0, 3), depot, ...deliveries.slice(3)];
    let shift = newShift();
    for (const place of route) {
      expect(currentTargets(shift, places)).toContain(depot);
      shift = visit(startShift(shift), place);
    }
    expect(currentTargets(shift, places)).toEqual([]);
  });

  it('can load only with free space in the car and parcels in the depot', () => {
    expect(canLoadParcels(started(), places)).toBe(false);
    expect(canLoadParcels(visit(started(), deliveries[0]!), places)).toBe(true);
    const carWithEverything = startShift(newShift(9));
    expect(canLoadParcels(visit(carWithEverything, deliveries[0]!), places)).toBe(false);
  });

  it('finishes with the last delivery and stops the clock', () => {
    const route = [...deliveries.slice(0, 3), depot, ...deliveries.slice(3)];
    const finished = route.reduce(visit, started());
    expect(finished.phase).toBe('finished');
    expect(finished.deliveredIds).toHaveLength(6);
    expect(finished.secondsLeft).toBeGreaterThan(165);
    expect(wait(finished, parkedAt(depot), 2)).toEqual(finished);
  });

  it('finishes when time runs out, keeping what was delivered', () => {
    const late = wait(
      visit(started(), deliveries[0]!),
      { position: OPEN_ROAD, speed: 0, sideSpeed: 0 },
      181,
    );
    expect(late.phase).toBe('finished');
    expect(late.secondsLeft).toBe(0);
    expect(late.deliveredIds).toEqual(['A']);
  });

  it('lets a small car carry fewer parcels per trip', () => {
    const empty = deliveries.slice(0, 2).reduce(visit, startShift(newShift(2)));
    expect(currentTargets(empty, places)).toEqual([depot]);
    expect(visit(empty, depot).parcelsOnBoard).toBe(2);
  });

  it('lets a car with room for everything skip the depot', () => {
    const finished = deliveries.reduce(visit, startShift(newShift(9)));
    expect(finished.phase).toBe('finished');
  });
});

describe('parseShiftGoals', () => {
  it('rejects goals that cannot be met', () => {
    expect(() => parseShiftGoals({ durationSeconds: 60, threeStarSeconds: 90 })).toThrow();
    expect(() => parseShiftGoals({ durationSeconds: 60, threeStarSeconds: 0 })).toThrow();
  });
});
