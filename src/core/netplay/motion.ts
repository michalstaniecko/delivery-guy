import type { CarSpec } from '../car/carSpec';
import { crash, HARMLESS_IMPACT_SPEED, type CrashCar } from '../car/crash';
import { stepCar } from '../car/carPhysics';
import { withDamage } from '../car/damage';
import { HOLD_BRAKES } from '../car/input';
import type { CarInput, CarState, CollisionWorld } from '../car/types';
import { headingToVector } from '../iso';
import { distanceBetween, MAX_MOVE, shortestTurn } from './interpolation';

/** Rounding on the way from the server makes speeds change a bit faster than the pedals allow. */
const PEDAL_TOLERANCE = 1.05;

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
export function courseOnLane(
  before: CarState | undefined,
  now: CarState,
  seconds: number,
  spec: CarSpec,
): Course {
  const isKnown =
    before && seconds > 0 && distanceBetween(before.position, now.position) <= MAX_MOVE;
  if (!isKnown) return { type: 'lane', turnRate: 0, acceleration: 0 };
  const acceleration = (now.speed - before.speed) / seconds;
  return {
    type: 'lane',
    turnRate: shortestTurn(before.heading, now.heading) / seconds,
    acceleration: isDriversDoing(acceleration, spec) ? acceleration : 0,
  };
}

/** A sharper change is a bump against something, which does not go on. */
function isDriversDoing(acceleration: number, spec: CarSpec): boolean {
  return (
    acceleration <= spec.acceleration * PEDAL_TOLERANCE &&
    acceleration >= -spec.brakeDeceleration * PEDAL_TOLERANCE
  );
}

export function moveOn(other: OtherCar, dt: number, world: CollisionWorld): OtherCar {
  const { car, spec, course } = other;
  if (course.type === 'held') {
    return { ...other, car: stepCar(car, spec, course.input, dt, world) };
  }
  const speed = changeSpeed(car.speed, course.acceleration * dt, withDamage(spec, car.damage));
  const turn = speed === 0 ? 0 : course.turnRate * dt;
  const { x, y } = headingToVector(car.heading + turn / 2);
  const distance = ((car.speed + speed) / 2) * dt;
  const position = { x: car.position.x + x * distance, y: car.position.y + y * distance };
  return { ...other, car: { ...car, position, heading: car.heading + turn, speed } };
}

/** Lets two cars run into each other; one that follows a lane is thrown off it. */
export function meet(a: OtherCar, b: OtherCar, world: CollisionWorld): [OtherCar, OtherCar] {
  // Drivers who follow their lanes keep clear of each other by themselves.
  if (a.course.type === 'lane' && b.course.type === 'lane') return [a, b];
  const crashed = crash(a, b, world);
  if (!crashed) return [a, b];
  return [knock(a, crashed.cars[0]), knock(b, crashed.cars[1])];
}

/** The car after it knocked over something light; a driver on a lane only slows down. */
export function withPush(other: OtherCar, pushed: CarState): OtherCar {
  const { car, course } = other;
  if (pushed === car) return other;
  if (course.type === 'held') return { ...other, car: pushed };
  const speedChange = Math.hypot(pushed.speed - car.speed, pushed.sideSpeed);
  if (speedChange > HARMLESS_IMPACT_SPEED) return knock(other, pushed);
  const { damage } = pushed;
  return { ...other, car: { ...car, speed: Math.max(0, pushed.speed), damage } };
}

function knock(other: OtherCar, car: CarState): OtherCar {
  return { ...other, car, course: other.course.type === 'lane' ? KNOCKED : other.course };
}

/** Braking ends at a standstill rather than in reverse, and a car that stands stays there. */
function changeSpeed(speed: number, change: number, { maxForwardSpeed }: CarSpec): number {
  const changed = Math.min(speed + change, Math.max(speed, maxForwardSpeed));
  return speed * changed <= 0 ? 0 : changed;
}
