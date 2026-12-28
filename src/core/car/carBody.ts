import { headingToVector, type Vec2 } from '../iso';
import type { BodySpec } from './carSpec';
import type { Damage } from './damage';
import type { CarState } from './types';

/** The car as a rigid body of mass 1, moving freely in world space. */
export interface CarBody {
  position: Vec2;
  heading: number;
  velocity: Vec2;
  spin: number;
  /** Resistance to turning. */
  inertia: number;
}

export type CarPose = Pick<CarState, 'position' | 'heading'>;

const FULL_TURN = Math.PI * 2;

export function toBody(
  { position, heading, speed, sideSpeed, spin }: CarState,
  spec: BodySpec,
): CarBody {
  const forward = headingToVector(heading);
  const left = turnLeft(forward);
  const velocity = add(scale(forward, speed), scale(left, sideSpeed));
  return { position, heading, velocity, spin, inertia: inertiaOf(spec) };
}

/** A uniform rectangle's, scaled. */
export function inertiaOf({ rotationalInertia, length, width }: BodySpec): number {
  return (rotationalInertia * (length ** 2 + width ** 2)) / 12;
}

export function toCarState(
  { position, heading, velocity, spin }: CarBody,
  damage: Damage,
): CarState {
  const forward = headingToVector(heading);
  return {
    position,
    heading: normalizeHeading(heading),
    speed: dot(velocity, forward),
    sideSpeed: dot(velocity, turnLeft(forward)),
    spin,
    damage,
  };
}

/** Corners of the car, going round its outline. */
export function carCorners(
  { position, heading }: CarPose,
  spec: Pick<BodySpec, 'length' | 'width'>,
): Vec2[] {
  const along = scale(headingToVector(heading), spec.length / 2);
  const across = scale(turnLeft(headingToVector(heading)), spec.width / 2);
  return [
    add(position, add(along, across)),
    add(position, subtract(along, across)),
    subtract(position, add(along, across)),
    subtract(position, subtract(along, across)),
  ];
}

export function velocityAt(body: CarBody, point: Vec2): Vec2 {
  const arm = subtract(point, body.position);
  return add(body.velocity, scale(turnLeft(arm), body.spin));
}

export function applyImpulse(body: CarBody, point: Vec2, impulse: Vec2): CarBody {
  const arm = subtract(point, body.position);
  return {
    ...body,
    velocity: add(body.velocity, impulse),
    spin: body.spin + dot(impulse, turnLeft(arm)) / body.inertia,
  };
}

/** Impulse along `direction` that changes the speed of `point` in that direction by 1. */
export function impulsePerSpeed(body: CarBody, point: Vec2, direction: Vec2): number {
  const lever = dot(direction, turnLeft(subtract(point, body.position)));
  return 1 / (1 + lever ** 2 / body.inertia);
}

export function normalizeHeading(heading: number): number {
  return ((heading % FULL_TURN) + FULL_TURN) % FULL_TURN;
}

export function add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function subtract(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function scale(vector: Vec2, factor: number): Vec2 {
  return { x: vector.x * factor, y: vector.y * factor };
}

export function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

/** Quarter turn counter-clockwise on screen, where +y points down. */
export function turnLeft({ x, y }: Vec2): Vec2 {
  return { x: y, y: -x };
}
