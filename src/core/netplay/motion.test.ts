import { describe, expect, it } from 'vitest';
import { createCar } from '../car/carPhysics';
import { PICKUP, VAN } from '../car/carSpec';
import { HANDS_OFF } from '../car/input';
import type { CarState } from '../car/types';
import { courseOnLane, KNOCKED, meet, moveOn, withPush, type OtherCar } from './motion';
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
    const car = moveFor(1, vanOn(at(0, 200), courseOnLane(undefined, at(0, 200), 0, VAN)));
    expect(car.position.x).toBeCloseTo(200);
    expect(car.heading).toBe(0);
  });

  it('goes on round a bend, also past a full turn', () => {
    const now = at(0, 100, 0.05);
    const course = courseOnLane(at(-6, 100, 2 * Math.PI - 0.05), now, 0.1, VAN);
    expect(moveFor(0.5, vanOn(now, course)).heading).toBeCloseTo(0.55);
  });

  it('brakes to a standstill, but not into reverse', () => {
    const now = at(0, 100);
    const course = courseOnLane(at(-10, 150), now, 0.1, VAN);
    const car = moveFor(2, vanOn(now, course));
    expect(car.speed).toBe(0);
    expect(car.position.x).toBeCloseTo(10, -1);
  });

  it('is unknown for a car that has just been put somewhere else', () => {
    const course = courseOnLane(at(-900, 50, 2), at(0, 200), 0.1, VAN);
    expect(course).toEqual({ type: 'lane', turnRate: 0, acceleration: 0 });
  });

  it('does not take a bump for lasting brakes', () => {
    const now = at(0, 145);
    const course = courseOnLane(at(-13, 200), now, 2 * TICK_SECONDS, VAN);
    expect(moveFor(0.5, vanOn(now, course)).speed).toBe(145);
  });

  it('speeds up no further than the car can go', () => {
    const now = at(0, VAN.maxForwardSpeed - 5);
    const course = courseOnLane(at(-20, VAN.maxForwardSpeed - 20), now, 0.1, VAN);
    expect(moveFor(1, vanOn(now, course)).speed).toBe(VAN.maxForwardSpeed);
  });
});

describe('meet', () => {
  const lane = courseOnLane(undefined, at(0, 0), 0, VAN);
  const player = { type: 'held', input: HANDS_OFF } as const;
  const pickup: OtherCar = { id: 0, car: at(0, 300), spec: PICKUP, course: player };

  it('throws a car off its lane, after which it slides to a rest', () => {
    const [hitting, hit] = meet(pickup, vanOn(at(70, 0), lane), OPEN_GROUND);
    expect(hitting.car.speed).toBeLessThan(300);
    expect(hit.course).toBe(KNOCKED);
    expect(hit.car.speed).toBeGreaterThan(50);
    expect(moveFor(3, hit).speed).toBe(0);
  });

  it('leaves the controls of players as they are', () => {
    const [a, b] = meet(pickup, vanOn(at(70, 0), player), OPEN_GROUND);
    expect([a.course, b.course]).toEqual([player, player]);
  });

  it('changes nothing when the cars do not touch, or both follow lanes', () => {
    const far = vanOn(at(200, 0), lane);
    expect(meet(pickup, far, OPEN_GROUND)).toEqual([pickup, far]);
    const close = vanOn(at(70, 0), lane);
    const queueing = { ...pickup, course: lane };
    expect(meet(queueing, close, OPEN_GROUND)).toEqual([queueing, close]);
  });
});

describe('withPush', () => {
  const van = vanOn(at(0, 200), courseOnLane(undefined, at(0, 200), 0, VAN));

  it('only slows a driver on a lane, unless the hit was hard', () => {
    expect(withPush(van, at(0, 170))).toEqual({ ...van, car: at(0, 170) });
    expect(withPush(van, at(0, 100)).course).toBe(KNOCKED);
  });
});
