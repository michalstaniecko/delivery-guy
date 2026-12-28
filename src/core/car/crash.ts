import type { Vec2 } from '../iso';
import { entrySeparation, intersectPolygons, separationOf, type Separation } from '../polygon';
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
import type { BodySpec, CarSpec } from './carSpec';
import { findContacts } from './contacts';
import { damageFromHit } from './damage';
import { SIMULATION } from './simulation';
import type { CarState, CollisionWorld } from './types';

/** Fraction of the impact speed that throws two cars apart; the rest crumples metal. */
const BOUNCE = 0.3;
const FRICTION = 0.3;
/** Softer touches throw nobody off their way, and nobody is to blame for them. */
export const HARMLESS_IMPACT_SPEED = 60;
/** Leaves a hair's breadth between the cars, so that rounding does not bring the overlap back. */
const CLEARANCE = 0.01;

/** A bit more than a frame, as bodies may have touched before it, and have slowed down since. */
const LONGEST_ENTRY = SIMULATION.maxFrameDt * 1.5;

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

/** One of two bodies in a collision: a car, or something that a car can knock over. */
export interface Party {
  body: CarBody;
  spec: BodySpec;
}

/** Where two bodies overlap. */
export interface Touch {
  point: Vec2;
  /** Unit vector from the first body to the second. */
  normal: Vec2;
  depth: number;
}

/**
 * Bounces two overlapping cars off each other and moves them apart, each the less the heavier
 * it is; undefined when they do not touch.
 */
export function crash(a: CrashCar, b: CrashCar, world: CollisionWorld): Crash | undefined {
  if (!areWithinReach(a.car, a.spec, b.car, b.spec)) return undefined;
  const partyA = { body: toBody(a.car, a.spec), spec: a.spec };
  const partyB = { body: toBody(b.car, b.spec), spec: b.spec };
  const touch = findTouch(partyA, partyB, separationOf);
  if (!touch) return undefined;
  const impactSpeed = closingSpeed(partyA, partyB, touch);
  const approachSpeed = dot(velocityAt(partyA.body, touch.point), touch.normal);
  const [bodyA, bodyB] = collide(partyA, partyB, touch, world);
  return {
    cars: [
      carAfterHit(a, partyA.body, bodyA, touch.point),
      carAfterHit(b, partyB.body, bodyB, touch.point),
    ],
    impactSpeed,
    approachSpeed,
  };
}

/** The car with the motion that a collision gave it, and the dent that it left. */
export function carAfterHit(
  { car, spec }: CrashCar,
  before: CarBody,
  after: CarBody,
  point: Vec2,
): CarState {
  return toCarState(after, damageFromHit(car.damage, before, after, point, spec));
}

/** Whether the first car drove into the second, rather than the other way round. */
export function isCausedByFirst({ impactSpeed, approachSpeed }: Omit<Crash, 'cars'>): boolean {
  return impactSpeed > HARMLESS_IMPACT_SPEED && approachSpeed >= impactSpeed / 2;
}

export function isCausedBySecond({ impactSpeed, approachSpeed }: Omit<Crash, 'cars'>): boolean {
  return isCausedByFirst({ impactSpeed, approachSpeed: impactSpeed - approachSpeed });
}

/** Like the overlap of two cars, but reliable also when one of them is small. */
export function findEntryTouch(a: Party, b: Party): Touch | undefined {
  if (!areWithinReach(a.body, a.spec, b.body, b.spec)) return undefined;
  const velocity = relativeVelocity(a, b, b.body.position);
  return findTouch(a, b, (outlineA, outlineB) =>
    entrySeparation(outlineA, outlineB, velocity, LONGEST_ENTRY),
  );
}

/** How far `b` must move to be clear of `a`; undefined when they do not touch. */
export function wayClearOf(a: CrashCar, b: CrashCar): Vec2 | undefined {
  if (!areWithinReach(a.car, a.spec, b.car, b.spec)) return undefined;
  const { normal, depth } = separationOf(carCorners(a.car, a.spec), carCorners(b.car, b.spec));
  return depth > 0 ? scale(normal, depth) : undefined;
}

/** Exchanges momentum between two bodies that touch, and moves them apart. */
export function collide(
  a: Party,
  b: Party,
  touch: Touch,
  world: CollisionWorld,
): [CarBody, CarBody] {
  const [bouncedA, bouncedB] = exchangeImpulse(a, b, touch, closingSpeed(a, b, touch));
  const offset = scale(touch.normal, touch.depth + CLEARANCE);
  const [clearA, clearB] = moveApart(bouncedA, bouncedB, offset, world);
  return [clearA.body, clearB.body];
}

export function closingSpeed(a: Party, b: Party, { point, normal }: Touch): number {
  return Math.max(0, -dot(relativeVelocity(a, b, point), normal));
}

function findTouch(
  a: Party,
  b: Party,
  separate: (a: readonly Vec2[], b: readonly Vec2[]) => Separation,
): Touch | undefined {
  const outlineA = carCorners(a.body, a.spec);
  const outlineB = carCorners(b.body, b.spec);
  const { normal, depth } = separate(outlineA, outlineB);
  if (depth <= 0) return undefined;
  const shared = intersectPolygons(outlineA, outlineB);
  if (shared.length === 0) return undefined;
  return { point: scale(shared.reduce(add), 1 / shared.length), normal, depth };
}

function areWithinReach(
  a: { position: Vec2 },
  specA: BodySpec,
  b: { position: Vec2 },
  specB: BodySpec,
): boolean {
  const reach = (diagonalOf(specA) + diagonalOf(specB)) / 2;
  const between = subtract(b.position, a.position);
  return dot(between, between) < reach ** 2;
}

const diagonalOf = ({ length, width }: BodySpec) => Math.hypot(length, width);

function exchangeImpulse(
  a: Party,
  b: Party,
  { point, normal }: Touch,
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
