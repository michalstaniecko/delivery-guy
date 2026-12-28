import { headingToVector, type Vec2 } from '../iso';
import { dot, subtract, turnLeft, type CarBody } from './carBody';
import type { BodySpec, CarSpec } from './carSpec';

/** Parts of the bodywork that are crushed on their own, each 0 when straight and 1 when flattened. */
export const BODY_PARTS = [
  'frontLeft',
  'frontRight',
  'left',
  'right',
  'rearLeft',
  'rearRight',
] as const;
export type BodyPart = (typeof BODY_PARTS)[number];
export type Damage = Readonly<Record<BodyPart, number>>;

export const NO_DAMAGE: Damage = {
  frontLeft: 0,
  frontRight: 0,
  left: 0,
  right: 0,
  rearLeft: 0,
  rearRight: 0,
};

const CRUSH = {
  /** Tin springs back after a hit that changes the speed of the car by less than this. */
  elasticSpeed: 80,
  /** A single hit this hard flattens the part. */
  flatteningSpeed: 480,
  /** How far along the car a hit reaches, compared to how far it reaches across. */
  reachAlong: 1.8,
  /** Between the server and the browsers damage travels in such steps, so nobody counts finer. */
  steps: 255,
} as const;

/** How a car with all wheels bent as far as they go compares to one that is straight. */
const BENT_WHEELS = {
  topSpeed: 0.65,
  power: 0.5,
  brakes: 0.7,
  steering: 0.75,
  grip: 0.75,
  /** Wheels that rub against the bodywork stop a coasting car sooner. */
  drag: 2,
  /** Angle in radians by which the front wheels point away from where the driver steers. */
  pull: 0.035,
  /** Share of a crushed side that reaches the wheels at its ends. */
  fromSide: 0.5,
} as const;

/** Where the middle of each part lies: along the car and across it, from -1 to 1, left is positive. */
const PART_PLACES: Readonly<Record<BodyPart, Vec2>> = {
  frontLeft: { x: 1, y: 1 },
  frontRight: { x: 1, y: -1 },
  left: { x: 0, y: 1 },
  right: { x: 0, y: -1 },
  rearLeft: { x: -1, y: 1 },
  rearRight: { x: -1, y: -1 },
};

/** A car as damage lets it drive. */
export interface DamagedSpec extends CarSpec {
  /** Angle in radians by which the front wheels point to the left with the steering straight. */
  steeringPull: number;
}

/**
 * Damage after a collision that turned the motion of `before` into that of `after`. The change of
 * speed is what crushes a car: it grows with the impact, and is smaller for the heavier of two cars.
 */
export function damageFromHit(
  damage: Damage,
  before: CarBody,
  after: Pick<CarBody, 'velocity'>,
  point: Vec2,
  spec: Pick<BodySpec, 'length' | 'width'>,
): Damage {
  const change = subtract(after.velocity, before.velocity);
  const hitSpeed = Math.hypot(change.x, change.y);
  if (hitSpeed <= CRUSH.elasticSpeed) return damage;
  const place = placeOnCar(before, point, spec);
  return mapParts((part) => crush(damage[part], hitSpeed * nearness(place, PART_PLACES[part])));
}

export function isDamaged(damage: Damage): boolean {
  return BODY_PARTS.some((part) => damage[part] > 0);
}

export function isSameDamage(a: Damage, b: Damage): boolean {
  return a === b || BODY_PARTS.every((part) => a[part] === b[part]);
}

export function withDamage(spec: CarSpec, damage: Damage): DamagedSpec {
  if (!isDamaged(damage)) return { ...spec, steeringPull: 0 };
  const { left, right } = damage;
  const wheel = (corner: number, side: number) => Math.min(1, corner + side * BENT_WHEELS.fromSide);
  const frontLeft = wheel(damage.frontLeft, left);
  const frontRight = wheel(damage.frontRight, right);
  const rearLeft = wheel(damage.rearLeft, left);
  const rearRight = wheel(damage.rearRight, right);
  const front = (frontLeft + frontRight) / 2;
  const rear = (rearLeft + rearRight) / 2;
  // One badly bent wheel slows a car more than the same damage spread over all four.
  const bent = Math.hypot(frontLeft, frontRight, rearLeft, rearRight) / 2;
  const worn = (value: number, share: number, extent: number) => value * (1 + (share - 1) * extent);
  return {
    ...spec,
    maxForwardSpeed: worn(spec.maxForwardSpeed, BENT_WHEELS.topSpeed, bent),
    maxReverseSpeed: worn(spec.maxReverseSpeed, BENT_WHEELS.topSpeed, bent),
    acceleration: worn(spec.acceleration, BENT_WHEELS.power, bent),
    reverseAcceleration: worn(spec.reverseAcceleration, BENT_WHEELS.power, bent),
    brakeDeceleration: worn(spec.brakeDeceleration, BENT_WHEELS.brakes, bent),
    rollingDrag: worn(spec.rollingDrag, BENT_WHEELS.drag, bent),
    steeringRate: worn(spec.steeringRate, BENT_WHEELS.steering, front),
    frontGrip: worn(spec.frontGrip, BENT_WHEELS.grip, front),
    rearGrip: worn(spec.rearGrip, BENT_WHEELS.grip, rear),
    // The side whose wheels rub is held back, so the car turns toward it.
    steeringPull: BENT_WHEELS.pull * (frontLeft - frontRight),
  };
}

export function mapParts(valueOf: (part: BodyPart) => number): Damage {
  return {
    frontLeft: valueOf('frontLeft'),
    frontRight: valueOf('frontRight'),
    left: valueOf('left'),
    right: valueOf('right'),
    rearLeft: valueOf('rearLeft'),
    rearRight: valueOf('rearRight'),
  };
}

/** Damage in whole steps from 0 to 255, for the network and the graphics card. */
export const toSteps = (extent: number): number => Math.round(extent * CRUSH.steps);
export const fromSteps = (steps: number): number => steps / CRUSH.steps;

/**
 * The depth of a dent grows evenly with the speed of the hit. Hits add up by the energy that the
 * metal has taken in, so each next one of the same strength leaves less of a mark.
 */
function crush(extent: number, hitSpeed: number): number {
  const { elasticSpeed, flatteningSpeed } = CRUSH;
  if (hitSpeed <= elasticSpeed) return extent;
  const range = flatteningSpeed - elasticSpeed;
  const hitSpeedSoFar = extent > 0 ? elasticSpeed + extent * range : 0;
  const crushed = (Math.hypot(hitSpeedSoFar, hitSpeed) - elasticSpeed) / range;
  return fromSteps(toSteps(Math.min(1, crushed)));
}

function placeOnCar(
  { position, heading }: CarBody,
  point: Vec2,
  { length, width }: Pick<BodySpec, 'length' | 'width'>,
): Vec2 {
  const forward = headingToVector(heading);
  const offset = subtract(point, position);
  const clamp = (value: number) => Math.max(-1, Math.min(1, value));
  return {
    x: clamp(dot(offset, forward) / (length / 2)),
    y: clamp(dot(offset, turnLeft(forward)) / (width / 2)),
  };
}

/** Share of a hit at one place that reaches another, from 0 to 1. */
function nearness(hit: Vec2, part: Vec2): number {
  const distance = Math.hypot((hit.x - part.x) * CRUSH.reachAlong, hit.y - part.y);
  return Math.max(0, 1 - (distance / 2) ** 2);
}
