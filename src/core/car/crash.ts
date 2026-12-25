import type { Vec2 } from '../iso';
import { intersectPolygons, separationOf } from '../polygon';
import {
  add,
  applyImpulse,
  carCorners,
  dot,
  impulsePerSpeed,
  scale,
  subtract,
  toBody,
  toCarState,
  turnLeft,
  velocityAt,
  type CarBody,
} from './carBody';
import type { CarSpec } from './carSpec';
import { findContacts } from './contacts';
import { SIMULATION } from './simulation';
import type { CarState, CollisionWorld } from './types';

/** Fraction of the impact speed that throws two cars apart; the rest crumples metal. */
const BOUNCE = 0.3;
const FRICTION = 0.3;
/** Leaves a hair's breadth between the cars, so that rounding does not bring the overlap back. */
const CLEARANCE = 0.01;

export interface CrashCar {
  car: CarState;
  spec: CarSpec;
}

export interface Crash {
  cars: [CarState, CarState];
  /** How fast the cars were closing in on each other where they met. */
  impactSpeed: number;
  /** The part of `impactSpeed` that the first car brought in; negative if it was moving away. */
  approachSpeed: number;
}

interface Party {
  body: CarBody;
  spec: CarSpec;
}

/**
 * Bounces two overlapping cars off each other and moves them apart, each the less the heavier
 * it is; undefined when they do not touch.
 */
export function crash(a: CrashCar, b: CrashCar, world: CollisionWorld): Crash | undefined {
  const reach = (reachOf(a.spec) + reachOf(b.spec)) / 2;
  const between = subtract(b.car.position, a.car.position);
  if (dot(between, between) >= reach ** 2) return undefined;

  const outlineA = carCorners(a.car, a.spec);
  const outlineB = carCorners(b.car, b.spec);
  const { normal, depth } = separationOf(outlineA, outlineB);
  const shared = intersectPolygons(outlineA, outlineB);
  if (depth <= 0 || shared.length === 0) return undefined;

  const point = scale(shared.reduce(add), 1 / shared.length);
  const partyA = { body: toBody(a.car, a.spec), spec: a.spec };
  const partyB = { body: toBody(b.car, b.spec), spec: b.spec };
  const impactSpeed = Math.max(0, closingSpeed(partyA, partyB, point, normal));
  const approachSpeed = dot(velocityAt(partyA.body, point), normal);
  const [bouncedA, bouncedB] = exchangeImpulse(partyA, partyB, point, normal, impactSpeed);
  const [clearA, clearB] = moveApart(bouncedA, bouncedB, scale(normal, depth + CLEARANCE), world);
  return { cars: [toCarState(clearA.body), toCarState(clearB.body)], impactSpeed, approachSpeed };
}

const reachOf = ({ length, width }: CarSpec) => Math.hypot(length, width);

/** `normal` points from `a` to `b`. */
function closingSpeed(a: Party, b: Party, point: Vec2, normal: Vec2): number {
  return -dot(relativeVelocity(a, b, point), normal);
}

function exchangeImpulse(
  a: Party,
  b: Party,
  point: Vec2,
  normal: Vec2,
  impactSpeed: number,
): [Party, Party] {
  const bounce = impactSpeed > SIMULATION.minBounceSpeed ? BOUNCE : 0;
  const push = (1 + bounce) * impactSpeed * sharedMass(a, b, point, normal);
  const [pushedA, pushedB] = pushApart(a, b, point, scale(normal, push));

  const along = turnLeft(normal);
  const sliding = dot(relativeVelocity(pushedA, pushedB, point), along);
  const wantedRub = -sliding * sharedMass(pushedA, pushedB, point, along);
  const rub = Math.max(-FRICTION * push, Math.min(FRICTION * push, wantedRub));
  return pushApart(pushedA, pushedB, point, scale(along, rub));
}

function relativeVelocity(a: Party, b: Party, point: Vec2): Vec2 {
  return subtract(velocityAt(b.body, point), velocityAt(a.body, point));
}

/** Impulse along `direction` that changes the speed between the two cars at `point` by 1. */
function sharedMass(a: Party, b: Party, point: Vec2, direction: Vec2): number {
  const resistance = ({ body, spec }: Party) => spec.mass * impulsePerSpeed(body, point, direction);
  return 1 / (1 / resistance(a) + 1 / resistance(b));
}

function pushApart(a: Party, b: Party, point: Vec2, impulse: Vec2): [Party, Party] {
  const pushed = (party: Party, sign: 1 | -1) => ({
    ...party,
    body: applyImpulse(party.body, point, scale(impulse, sign / party.spec.mass)),
  });
  return [pushed(a, -1), pushed(b, 1)];
}

/** A car with a wall behind it stays put, and the other one makes all the room. */
function moveApart(a: Party, b: Party, offset: Vec2, world: CollisionWorld): [Party, Party] {
  const shareOfA = b.spec.mass / (a.spec.mass + b.spec.mass);
  const movedA = moveBy(a, scale(offset, -shareOfA));
  const movedB = moveBy(b, scale(offset, 1 - shareOfA));
  const isClear = ({ body, spec }: Party) => findContacts(body, spec, world).length === 0;
  if (!isClear(movedA)) return [a, moveBy(b, offset)];
  if (!isClear(movedB)) return [moveBy(a, scale(offset, -1)), b];
  return [movedA, movedB];
}

function moveBy(party: Party, offset: Vec2): Party {
  return {
    ...party,
    body: { ...party.body, position: add(party.body.position, offset) },
  };
}
