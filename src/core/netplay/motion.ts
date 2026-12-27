import { crash, type CrashCar } from '../car/crash';
import { stepCar } from '../car/carPhysics';
import { HOLD_BRAKES } from '../car/input';
import type { CarInput, CarState, CollisionWorld } from '../car/types';
import { headingToVector } from '../iso';
import { distanceBetween, MAX_MOVE, shortestTurn } from './interpolation';

/** What is known about where someone else's car is heading. */
export type Course =
  /** Obeys the same rules as the player's own car, with these controls held. */
  | { type: 'held'; input: CarInput }
  /** Follows a lane, so it goes on turning and gaining or losing speed as it just did. */
  | { type: 'lane'; turnRate: number; acceleration: number };

export interface OtherCar extends CrashCar {
  id: string | number;
  course: Course;
}

/** Slides with locked wheels, as traffic does after a crash. */
export const KNOCKED: Course = { type: 'held', input: HOLD_BRAKES };

/** The course of a car that follows a lane, from how it moved within the last `seconds`. */
export function courseOnLane(before: CarState | undefined, now: CarState, seconds: number): Course {
  const isKnown =
    before && seconds > 0 && distanceBetween(before.position, now.position) <= MAX_MOVE;
  if (!isKnown) return { type: 'lane', turnRate: 0, acceleration: 0 };
  return {
    type: 'lane',
    turnRate: shortestTurn(before.heading, now.heading) / seconds,
    acceleration: (now.speed - before.speed) / seconds,
  };
}

export function moveOn(other: OtherCar, dt: number, world: CollisionWorld): OtherCar {
  const { car, spec, course } = other;
  if (course.type === 'held') {
    return { ...other, car: stepCar(car, spec, course.input, dt, world) };
  }
  const speed = changeSpeed(car.speed, course.acceleration * dt);
  const turn = speed === 0 ? 0 : course.turnRate * dt;
  const { x, y } = headingToVector(car.heading + turn / 2);
  const distance = ((car.speed + speed) / 2) * dt;
  const position = { x: car.position.x + x * distance, y: car.position.y + y * distance };
  return { ...other, car: { ...car, position, heading: car.heading + turn, speed } };
}

/** Lets the player's car run into another; a car on a lane is thrown off its course. */
export function crashInto(
  mine: CrashCar,
  other: OtherCar,
  world: CollisionWorld,
): { car: CarState; other: OtherCar } {
  const crashed = crash(mine, other, world);
  if (!crashed) return { car: mine.car, other };
  const [car, hit] = crashed.cars;
  const course = other.course.type === 'lane' ? KNOCKED : other.course;
  return { car, other: { ...other, car: hit, course } };
}

/** Braking ends at a standstill rather than in reverse, and a car that stands stays there. */
function changeSpeed(speed: number, change: number): number {
  const changed = speed + change;
  return speed * changed <= 0 ? 0 : changed;
}
