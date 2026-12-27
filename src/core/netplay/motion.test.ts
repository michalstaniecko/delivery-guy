import { describe, expect, it } from 'vitest';
import { createCar } from '../car/carPhysics';
import { PICKUP, VAN } from '../car/carSpec';
import { HANDS_OFF } from '../car/input';
import type { CarState } from '../car/types';
import { distanceBetween } from './interpolation';
import { courseOnLane, crashInto, KNOCKED, moveOn, type OtherCar } from './motion';
import { TICK_SECONDS } from './netRules';

const OPEN_GROUND = { isSolidTile: () => false };
const at = (x: number, speed: number, heading = 0): CarState => ({
  ...createCar({ x, y: 0 }, heading),
  speed,
});
const vanOn = (car: CarState, course: OtherCar['course']): OtherCar => ({
  id: 1,
  car,
  spec: VAN,
  course,
});

function moveFor(seconds: number, van: OtherCar): CarState {
  let moved = van;
  for (let t = 0; t < seconds - 1e-9; t += TICK_SECONDS) {
    moved = moveOn(moved, TICK_SECONDS, OPEN_GROUND);
  }
  return moved.car;
}

describe('the course of a car on a lane', () => {
  it('goes straight on at the same speed when nothing else is known', () => {
    const car = moveFor(1, vanOn(at(0, 200), courseOnLane(undefined, at(0, 200), 0)));
    expect(car.position.x).toBeCloseTo(200);
    expect(car.heading).toBe(0);
  });

  it('goes on round a bend, also past a full turn', () => {
    const now = at(0, 100, 0.05);
    const course = courseOnLane(at(-6, 100, 2 * Math.PI - 0.05), now, 0.1);
    expect(moveFor(0.5, vanOn(now, course)).heading).toBeCloseTo(0.55);
  });

  it('brakes to a standstill, but not into reverse', () => {
    const now = at(0, 100);
    const course = courseOnLane(at(-10, 150), now, 0.1);
    const car = moveFor(2, vanOn(now, course));
    expect(car.speed).toBe(0);
    expect(car.position.x).toBeCloseTo(10, -1);
  });

  it('is unknown for a car that has just been put somewhere else', () => {
    const course = courseOnLane(at(-900, 50, 2), at(0, 200), 0.1);
    expect(course).toEqual({ type: 'lane', turnRate: 0, acceleration: 0 });
  });
});

describe('crashInto', () => {
  const lane = courseOnLane(undefined, at(0, 0), 0);
  const pickup = { car: at(0, 300), spec: PICKUP };

  it('throws a car off its lane, after which it slides to a rest', () => {
    const { car, other } = crashInto(pickup, vanOn(at(70, 0), lane), OPEN_GROUND);
    expect(car.speed).toBeLessThan(300);
    expect(other.course).toBe(KNOCKED);
    expect(other.car.speed).toBeGreaterThan(50);
    expect(moveFor(3, other).speed).toBe(0);
  });

  it('leaves the controls of another player as they are', () => {
    const course = { type: 'held', input: HANDS_OFF } as const;
    expect(crashInto(pickup, vanOn(at(70, 0), course), OPEN_GROUND).other.course).toBe(course);
  });

  it('changes nothing when the cars do not touch', () => {
    const far = vanOn(at(200, 0), lane);
    const met = crashInto(pickup, far, OPEN_GROUND);
    expect(met.other).toBe(far);
    expect(distanceBetween(met.car.position, pickup.car.position)).toBe(0);
  });
});
