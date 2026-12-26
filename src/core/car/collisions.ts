import {
  add,
  applyImpulse,
  dot,
  impulsePerSpeed,
  scale,
  turnLeft,
  velocityAt,
  type CarBody,
  type CarPose,
} from './carBody';
import type { BodySpec } from './carSpec';
import { findContacts, type Contact } from './contacts';
import { SIMULATION } from './simulation';
import type { CollisionWorld } from './types';

/** Contacts affect one another, e.g. both ends of a bumper, so they are solved in rounds. */
const SOLVER_ROUNDS = 20;
const MAX_PUSHES = 8;
/** Leaves a hair's breadth between car and wall, so rounding cannot bring the overlap back. */
const CLEARANCE = 0.01;

/**
 * Bounces, scrapes and turns a car that has moved into solid ground, then moves it clear.
 * Falls back to the pose in `before`, so a car that was clear never ends up overlapping.
 */
export function resolveCollisions(
  before: CarBody,
  moved: CarBody,
  spec: BodySpec,
  world: CollisionWorld,
): CarBody {
  const contacts = findContacts(moved, spec, world);
  if (contacts.length === 0) return moved;
  const bounced = bounceOff(moved, spec, contacts);
  return pushClear(bounced, spec, world) ?? { ...bounced, ...poseOf(before) };
}

function bounceOff(car: CarBody, spec: BodySpec, contacts: readonly Contact[]): CarBody {
  const hits = contacts.map((contact) => ({
    ...contact,
    reboundSpeed: reboundSpeed(spec, -dot(velocityAt(car, contact.point), contact.normal)),
    push: 0,
    rub: 0,
  }));
  let body = car;
  for (let round = 0; round < SOLVER_ROUNDS; round++) {
    for (const hit of hits) {
      const { point, normal, reboundSpeed: wanted } = hit;
      const missing = wanted - dot(velocityAt(body, point), normal);
      const push = Math.max(0, hit.push + missing * impulsePerSpeed(body, point, normal));
      body = applyImpulse(body, point, scale(normal, push - hit.push));
      hit.push = push;

      const along = turnLeft(normal);
      const sliding = dot(velocityAt(body, point), along);
      const maxRub = spec.wallFriction * hit.push;
      const wantedRub = hit.rub - sliding * impulsePerSpeed(body, point, along);
      const rub = Math.max(-maxRub, Math.min(maxRub, wantedRub));
      body = applyImpulse(body, point, scale(along, rub - hit.rub));
      hit.rub = rub;
    }
  }
  return body;
}

function reboundSpeed(spec: BodySpec, impactSpeed: number): number {
  return impactSpeed > SIMULATION.minBounceSpeed ? impactSpeed * spec.collisionBounce : 0;
}

function pushClear(car: CarBody, spec: BodySpec, world: CollisionWorld): CarBody | undefined {
  let body = car;
  for (let push = 0; push < MAX_PUSHES; push++) {
    const deepest = findContacts(body, spec, world).sort((a, b) => b.depth - a.depth)[0];
    if (!deepest) return body;
    const offset = scale(deepest.normal, deepest.depth + CLEARANCE);
    body = { ...body, position: add(body.position, offset) };
  }
  return findContacts(body, spec, world).length === 0 ? body : undefined;
}

function poseOf({ position, heading }: CarBody): CarPose {
  return { position, heading };
}
