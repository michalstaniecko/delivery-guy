import {
  add,
  applyImpulse,
  impulsePerSpeed,
  inertiaOf,
  scale,
  subtract,
  toBody,
  type CarBody,
} from '../car/carBody';
import type { BodySpec, CarSpec } from '../car/carSpec';
import { resolveCollisions } from '../car/collisions';
import {
  carAfterHit,
  closingSpeed,
  collide,
  findEntryTouch,
  type CrashCar,
  type Party,
} from '../car/crash';
import type { CarState, CollisionWorld } from '../car/types';
import { headingToVector, type Vec2 } from '../iso';
import { bodySpecOf, type PropKind } from './propCatalogue';
import { lyingTilt, type PropPose } from './propPose';
import type { PropPlacement } from './streetLayer';

export const PROP_PHYSICS = {
  /** As strong as the brakes of the cars suggest, so that props do not slide or fly for ages. */
  gravity: 900,
  groundFriction: 0.8,
  /** Fraction of the speed of a hit that throws a prop up, for hits faster than `liftingSpeed`. */
  lift: 0.3,
  liftingSpeed: 80,
  maxClimb: 120,
  /** Fraction of the falling speed with which a prop jumps off the ground again. */
  groundBounce: 0.35,
  /** Slower falls end on the ground. */
  minGroundBounce: 40,
  /** A hit pushes the bottom, so more speed than an ideal push would need goes into the fall. */
  tippingEffort: 1.5,
  minTiltRate: 1.5,
  maxTiltRate: 14,
  /** Slower than this, a prop has come to rest. */
  restSpeed: 5,
  restSpin: 0.2,
  /** Softer pushes, e.g. of a car that leans on a post, are not worth a new state. */
  minPush: 0.5,
  /** Thinner things would slip through between a car and a wall. */
  minThickness: 5,
} as const;

/** What an anchored prop weighs as long as it holds. */
const IMMOVABLE_MASS = 1e9;

export interface StreetProp {
  id: number;
  kind: PropKind;
  /** Where it stood at first. */
  origin: PropPlacement;
  /**
   * `placed` is untouched, and still anchored if its kind is. `moving` and `resting` follow a hit.
   */
  phase: 'placed' | 'moving' | 'resting';
  /** Its middle on the ground, with the heading in which it leans. */
  body: CarBody;
  /** See `PropPose`. */
  yaw: number;
  tilt: number;
  /** Above 0 while the prop falls over. */
  tiltRate: number;
  altitude: number;
  climb: number;
}

export interface PropsStep {
  props: readonly StreetProp[];
  /** In the order in which they were given; the same objects when they hit nothing. */
  cars: readonly CarState[];
}

export function createProps(placements: readonly PropPlacement[]): StreetProp[] {
  return placements.map((origin, id) => {
    const { kind, position, facing } = origin;
    const upright = { kind, yaw: 0, tilt: 0 };
    const body = {
      position,
      heading: facing,
      velocity: { x: 0, y: 0 },
      spin: 0,
      inertia: inertiaOf(specOf(upright)),
    };
    const still = { tilt: 0, tiltRate: 0, altitude: 0, climb: 0 };
    return { id, kind, origin, phase: 'placed', body, yaw: 0, ...still };
  });
}

/** Whether it was torn off the ground or knocked over, rather than just moved. */
export function isWrecked({ kind, phase, tilt }: StreetProp): boolean {
  return tilt > 0 || (kind.breakawayImpulse > 0 && phase !== 'placed');
}

export function poseOf({ body, yaw, tilt, altitude }: StreetProp): PropPose {
  return { heading: body.heading, yaw, tilt, altitude };
}

/** Where the middle of the base is; a leaning prop covers the ground ahead of it. */
export function basePositionOf({ kind, body, tilt }: StreetProp): Vec2 {
  return subtract(body.position, scale(headingToVector(body.heading), overhang(kind, tilt)));
}

/** Area of the ground that the prop covers, which grows as it falls over. */
export function specOf({ kind, yaw, tilt }: Pick<StreetProp, 'kind' | 'yaw' | 'tilt'>): BodySpec {
  const [cos, sin] = kind.isRound ? [1, 0] : [Math.abs(Math.cos(yaw)), Math.abs(Math.sin(yaw))];
  const depth = kind.length * cos + kind.width * sin;
  const breadth = kind.length * sin + kind.width * cos;
  const length = depth * Math.max(Math.cos(tilt), 0) + kind.height * Math.sin(tilt);
  const { minThickness } = PROP_PHYSICS;
  return bodySpecOf(kind, Math.max(length, minThickness), Math.max(breadth, minThickness));
}

/**
 * Moves what was knocked loose, and lets cars and props that touch pass on their momentum. An
 * anchored prop stops a car like a wall unless the impact is hard enough to tear it off.
 */
export function stepProps(
  props: readonly StreetProp[],
  cars: readonly CrashCar[],
  dt: number,
  world: CollisionWorld,
): PropsStep {
  const moved = props.map((prop) => (prop.phase === 'moving' ? moveProp(prop, dt, world) : prop));
  collideProps(moved, world);
  const movedCars = cars.map((car) => collideCar(car, moved, world));
  return { props: moved, cars: movedCars };
}

function moveProp(prop: StreetProp, dt: number, world: CollisionWorld): StreetProp {
  const flying = fly(prop, dt);
  const falling = fall(flying, dt);
  const spec = specOf(falling);
  const isOnGround = flying.altitude === 0;
  const slowed = {
    ...(isOnGround ? rub(prop.body, spec, dt) : prop.body),
    inertia: inertiaOf(spec),
  };
  const leaning = overhang(prop.kind, falling.tilt) - overhang(prop.kind, prop.tilt);
  const forward = headingToVector(slowed.heading);
  const moved = {
    ...slowed,
    position: add(add(slowed.position, scale(slowed.velocity, dt)), scale(forward, leaning)),
    heading: slowed.heading + slowed.spin * dt,
  };
  const { body } = resolveCollisions(slowed, moved, spec, world);
  const next = { ...falling, body };
  return isStill(next) ? comeToRest(next) : next;
}

function isStill({ body, altitude, climb, tiltRate }: StreetProp): boolean {
  const { restSpeed, restSpin } = PROP_PHYSICS;
  const isSettled = altitude === 0 && climb === 0 && tiltRate === 0;
  return isSettled && speedOf(body) < restSpeed && Math.abs(body.spin) < restSpin;
}

function comeToRest(prop: StreetProp): StreetProp {
  return { ...prop, phase: 'resting', body: { ...prop.body, velocity: { x: 0, y: 0 }, spin: 0 } };
}

function fly(prop: StreetProp, dt: number): StreetProp {
  if (prop.altitude === 0 && prop.climb === 0) return prop;
  const climb = prop.climb - PROP_PHYSICS.gravity * dt;
  const altitude = prop.altitude + climb * dt;
  if (altitude > 0) return { ...prop, climb, altitude };
  const rebound = -climb * PROP_PHYSICS.groundBounce;
  return { ...prop, altitude: 0, climb: rebound > PROP_PHYSICS.minGroundBounce ? rebound : 0 };
}

/** Topples like a rod whose foot stays on the ground. */
function fall(prop: StreetProp, dt: number): StreetProp {
  if (prop.tiltRate === 0) return prop;
  const pull = ((1.5 * PROP_PHYSICS.gravity) / prop.kind.height) * Math.sin(prop.tilt);
  const tiltRate = prop.tiltRate + pull * dt;
  const tilt = prop.tilt + tiltRate * dt;
  const lying = lyingTilt(prop.kind, prop.yaw);
  return tilt < lying ? { ...prop, tilt, tiltRate } : { ...prop, tilt: lying, tiltRate: 0 };
}

function rub(body: CarBody, { length, width }: BodySpec, dt: number): CarBody {
  const slowing = PROP_PHYSICS.groundFriction * PROP_PHYSICS.gravity * dt;
  const speed = speedOf(body);
  // Friction acts along the whole length, which is what stops a spinning rod.
  const spinSlowing = (3 * slowing) / Math.hypot(length, width);
  return {
    ...body,
    velocity: scale(body.velocity, speed > slowing ? 1 - slowing / speed : 0),
    spin: Math.sign(body.spin) * Math.max(0, Math.abs(body.spin) - spinSlowing),
  };
}

function overhang(kind: PropKind, tilt: number): number {
  return (kind.height / 2) * Math.sin(tilt);
}

const speedOf = ({ velocity }: CarBody) => Math.hypot(velocity.x, velocity.y);

function collideProps(props: StreetProp[], world: CollisionWorld): void {
  for (let i = 0; i < props.length; i++) {
    if (props[i]!.phase !== 'moving') continue;
    for (let j = 0; j < props.length; j++) {
      const striker = props[i]!;
      const other = props[j]!;
      if (i === j || !mayTouch(striker.body.position, reachOf(striker.kind), other)) continue;
      // Two moving props would otherwise meet twice.
      if (other.phase === 'moving' && j < i) continue;
      if (striker.altitude > other.kind.height || other.altitude > striker.kind.height) continue;
      const hit = strike({ body: striker.body, spec: specOf(striker) }, other, world);
      if (!hit) continue;
      props[i] = pushed(striker, hit.striker, false);
      props[j] = hit.prop;
    }
  }
}

function collideCar({ car, spec }: CrashCar, props: StreetProp[], world: CollisionWorld): CarState {
  let state = car;
  const reach = Math.hypot(spec.length, spec.width) / 2;
  for (let i = 0; i < props.length; i++) {
    const prop = props[i]!;
    if (!mayTouch(state.position, reach, prop) || prop.altitude > roofHeight(spec)) continue;
    const body = toBody(state, spec);
    const hit = strike({ body, spec }, prop, world);
    if (!hit) continue;
    state = carAfterHit({ car: state, spec }, body, hit.striker, hit.point);
    props[i] = hit.prop;
  }
  return state;
}

/** The body height is given in pixels on screen, where the camera foreshortens it. */
function roofHeight({ bodyHeight }: CarSpec): number {
  return bodyHeight / Math.cos(Math.PI / 6);
}

/** Cheap enough to ask for every car and prop in the city. */
function mayTouch(point: Vec2, reach: number, { kind, body: { position } }: StreetProp): boolean {
  const range = reach + reachOf(kind);
  return Math.abs(position.x - point.x) < range && Math.abs(position.y - point.y) < range;
}

const reachOf = ({ length, width, height }: PropKind) => Math.max(length + width, height + width);

interface Strike {
  striker: CarBody;
  prop: StreetProp;
  point: Vec2;
}

function strike(striker: Party, prop: StreetProp, world: CollisionWorld): Strike | undefined {
  const target: Party = { body: prop.body, spec: specOf(prop) };
  const touch = findEntryTouch(striker, target);
  if (!touch) return undefined;
  const { point, normal } = touch;
  const isAnchored = prop.phase === 'placed' && prop.kind.breakawayImpulse > 0;
  if (!isAnchored) {
    const [body, hitBody] = collide(striker, target, touch, world);
    return { striker: body, prop: pushed(prop, hitBody, false), point };
  }
  const impulse =
    closingSpeed(striker, target, touch) *
    impulsePerSpeed(striker.body, point, normal) *
    striker.spec.mass;
  if (impulse < prop.kind.breakawayImpulse) {
    const wall = { ...target, spec: { ...target.spec, mass: IMMOVABLE_MASS } };
    return { striker: collide(striker, wall, touch, world)[0], prop, point };
  }
  const spent = scale(normal, -prop.kind.breakawayImpulse / striker.spec.mass);
  const slowed = { ...striker, body: applyImpulse(striker.body, point, spent) };
  const [body, hitBody] = collide(slowed, target, touch, world);
  return { striker: body, prop: pushed(prop, hitBody, true), point };
}

/** The prop after a hit that has given it the motion of `body`. */
function pushed(prop: StreetProp, body: CarBody, isTornOff: boolean): StreetProp {
  const push = subtract(body.velocity, prop.body.velocity);
  const speed = Math.hypot(push.x, push.y);
  if (speed < PROP_PHYSICS.minPush && prop.phase !== 'moving') {
    return { ...prop, phase: prop.phase === 'placed' ? 'resting' : prop.phase, body };
  }
  const { liftingSpeed, lift, maxClimb } = PROP_PHYSICS;
  const climb = speed > liftingSpeed ? Math.min(speed * lift, maxClimb) : 0;
  const hit = { ...prop, phase: 'moving' as const, body, climb: Math.max(prop.climb, climb) };
  const isUpright = prop.tilt === 0 && prop.tiltRate === 0;
  return isUpright && (isTornOff || speed > tippingSpeed(prop)) ? topple(hit, push, speed) : hit;
}

/** Speed that lifts the middle of the prop over its edge. */
function tippingSpeed(prop: StreetProp): number {
  const { gravity, tippingEffort } = PROP_PHYSICS;
  const halfHeight = prop.kind.height / 2;
  const { length, width } = specOf(prop);
  const rise = Math.hypot(halfHeight, Math.min(length, width) / 2) - halfHeight;
  return tippingEffort * Math.sqrt(2 * gravity * rise);
}

function topple(prop: StreetProp, push: Vec2, speed: number): StreetProp {
  const { minTiltRate, maxTiltRate } = PROP_PHYSICS;
  const direction = Math.atan2(-push.y, push.x);
  const quarter = Math.PI / 2;
  const turn = direction - prop.body.heading;
  const leanTurn = prop.kind.isRound ? turn : Math.round(turn / quarter) * quarter;
  const tiltRate = Math.min(Math.max(speed / prop.kind.height, minTiltRate), maxTiltRate);
  return {
    ...prop,
    body: { ...prop.body, heading: prop.body.heading + leanTurn },
    yaw: prop.yaw - leanTurn,
    tiltRate,
  };
}
