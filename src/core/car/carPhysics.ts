import { headingToVector, type Vec2 } from '../iso';
import type { CarInput, CarState, CollisionWorld } from './types';

/** Arcade driving model tuning. Units: world pixels, radians, seconds. */
export const CAR_TUNING = {
  maxForwardSpeed: 380,
  maxReverseSpeed: 130,
  acceleration: 220,
  reverseAcceleration: 160,
  brakeDeceleration: 600,
  rollingDrag: 120,
  /** How quickly slow ground, such as grass, brings a faster car down to its speed limit. */
  slowGroundDeceleration: 600,
  /** Heading change per second with full lock at or above `fullSteeringSpeed`. */
  steeringRate: 2.6,
  /** Below this speed steering is proportionally weaker, so a parked car cannot spin. */
  fullSteeringSpeed: 90,
  /** Fraction of speed kept, in the opposite direction, after hitting a wall head-on. */
  collisionBounce: 0.2,
  /**
   * Speed lost per second, as a fraction, while scraping along a wall: the base
   * amount for a grazing touch plus up to `wallScrapeDrag` for a steep hit.
   */
  wallGrazeDrag: 0.3,
  wallScrapeDrag: 6,
  carLength: 72,
  carWidth: 32,
  /** Longer frames (tab switches, hitches) are cut short to keep the simulation stable. */
  maxFrameDt: 0.05,
  maxSubstepDt: 1 / 120,
  /** Gap between collision probes on the car's outline; also the deepest a solid corner can poke in. */
  footprintSampleSpacing: 6,
  pixelsPerMetre: 17,
} as const;

const FULL_TURN = Math.PI * 2;

export function createCar(position: Vec2, heading: number): CarState {
  return { position: { ...position }, heading: normalizeHeading(heading), speed: 0 };
}

/** Advances the car by `dt` seconds; never leaves it overlapping solid ground. */
export function stepCar(
  car: CarState,
  input: CarInput,
  dt: number,
  world: CollisionWorld,
): CarState {
  const frameDt = Math.min(Math.max(dt, 0), CAR_TUNING.maxFrameDt);
  const substeps = Math.ceil(frameDt / CAR_TUNING.maxSubstepDt);
  let state = car;
  for (let i = 0; i < substeps; i++) {
    state = substep(state, input, frameDt / substeps, world);
  }
  return state;
}

/**
 * Points along the car's outline used for collision, no more than
 * `footprintSampleSpacing` apart so a solid tile's corner cannot slip between them.
 */
export function footprint({ position, heading }: CarState): Vec2[] {
  const forward = headingToVector(heading);
  const left = { x: forward.y, y: -forward.x };
  const halfLength = CAR_TUNING.carLength / 2;
  const halfWidth = CAR_TUNING.carWidth / 2;
  const corners: [along: number, across: number][] = [
    [halfLength, halfWidth],
    [halfLength, -halfWidth],
    [-halfLength, -halfWidth],
    [-halfLength, halfWidth],
  ];
  const toWorld = ([along, across]: [number, number]): Vec2 => ({
    x: position.x + forward.x * along + left.x * across,
    y: position.y + forward.y * along + left.y * across,
  });

  const points: Vec2[] = [];
  corners.forEach((from, i) => {
    const to = corners[(i + 1) % corners.length]!;
    const edgeLength = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const segments = Math.ceil(edgeLength / CAR_TUNING.footprintSampleSpacing);
    for (let step = 0; step < segments; step++) {
      const t = step / segments;
      points.push(toWorld([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]));
    }
  });
  return points;
}

export function speedToKmh(speed: number): number {
  return (speed / CAR_TUNING.pixelsPerMetre) * 3.6;
}

export function kmhToSpeed(kmh: number): number {
  return (kmh / 3.6) * CAR_TUNING.pixelsPerMetre;
}

function substep(car: CarState, input: CarInput, dt: number, world: CollisionWorld): CarState {
  const speedLimit = world.speedLimitAt?.(car.position) ?? Infinity;
  const speed = slowToLimit(car.speed, nextSpeed(car.speed, input, dt), speedLimit, dt);
  const heading = normalizeHeading(car.heading + headingChange(speed, input, dt));
  const direction = headingToVector(heading);
  const displacement = { x: direction.x * speed * dt, y: direction.y * speed * dt };
  return resolveMove(car, heading, speed, displacement, dt, world);
}

function nextSpeed(speed: number, input: CarInput, dt: number): number {
  const throttle = input.accelerate && !input.brakeOrReverse;
  const brakeOrReverse = input.brakeOrReverse && !input.accelerate;
  const bothPedals = input.accelerate && input.brakeOrReverse;

  if (throttle) {
    return speed < 0
      ? approach(speed, 0, CAR_TUNING.brakeDeceleration * dt)
      : approach(speed, CAR_TUNING.maxForwardSpeed, CAR_TUNING.acceleration * dt);
  }
  if (brakeOrReverse) {
    return speed > 0
      ? approach(speed, 0, CAR_TUNING.brakeDeceleration * dt)
      : approach(speed, -CAR_TUNING.maxReverseSpeed, CAR_TUNING.reverseAcceleration * dt);
  }
  if (bothPedals) return approach(speed, 0, CAR_TUNING.brakeDeceleration * dt);
  return approach(speed, 0, CAR_TUNING.rollingDrag * dt);
}

/** Keeps `wanted` within the limit, easing a car that arrives faster down to it. */
function slowToLimit(current: number, wanted: number, limit: number, dt: number): number {
  if (Math.abs(wanted) <= limit) return wanted;
  const slowed = Math.abs(current) - CAR_TUNING.slowGroundDeceleration * dt;
  return Math.sign(wanted) * Math.min(Math.abs(wanted), Math.max(limit, slowed));
}

/**
 * Steering follows the bicycle model's sign: in reverse the same wheel lock
 * turns the nose the other way, so the rear swings toward the steered side.
 */
function headingChange(speed: number, input: CarInput, dt: number): number {
  const steer = Number(input.steerLeft) - Number(input.steerRight);
  const grip = Math.min(Math.abs(speed) / CAR_TUNING.fullSteeringSpeed, 1);
  return steer * Math.sign(speed) * grip * CAR_TUNING.steeringRate * dt;
}

function resolveMove(
  car: CarState,
  heading: number,
  speed: number,
  displacement: Vec2,
  dt: number,
  world: CollisionWorld,
): CarState {
  const fits = (candidate: CarState) => !footprint(candidate).some((p) => world.isSolidAt(p));
  const moved = (offset: Vec2): CarState => ({
    position: { x: car.position.x + offset.x, y: car.position.y + offset.y },
    heading,
    speed,
  });

  const fullMove = moved(displacement);
  if (fits(fullMove)) return fullMove;

  const fullLength = Math.hypot(displacement.x, displacement.y);
  const slide = SLIDE_AXES.map((axis) => moved(project(displacement, axis)))
    .filter((candidate) => slideLength(candidate, car) > 0)
    .sort((a, b) => slideLength(b, car) - slideLength(a, car))
    .find(fits);
  if (slide) {
    const alignment = slideLength(slide, car) / fullLength;
    const drag = CAR_TUNING.wallGrazeDrag + CAR_TUNING.wallScrapeDrag * (1 - alignment);
    return { ...slide, speed: speed * Math.max(0, 1 - drag * dt) };
  }

  const bouncedSpeed = -speed * CAR_TUNING.collisionBounce;
  const rotatedInPlace = { position: car.position, heading, speed: bouncedSpeed };
  if (fits(rotatedInPlace)) return rotatedInPlace;
  return { ...car, speed: bouncedSpeed };
}

/**
 * Directions the car may slide in after a blocked move: the world axes, and the
 * map's tile edges, which run diagonally in world space (see `core/iso`).
 */
const SLIDE_AXES: readonly Vec2[] = [
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: Math.SQRT1_2, y: Math.SQRT1_2 },
  { x: Math.SQRT1_2, y: -Math.SQRT1_2 },
];

function project(vector: Vec2, unitAxis: Vec2): Vec2 {
  const length = vector.x * unitAxis.x + vector.y * unitAxis.y;
  return { x: unitAxis.x * length, y: unitAxis.y * length };
}

function slideLength(slide: CarState, from: CarState): number {
  return Math.hypot(slide.position.x - from.position.x, slide.position.y - from.position.y);
}

function approach(value: number, target: number, maxDelta: number): number {
  return value < target ? Math.min(value + maxDelta, target) : Math.max(value - maxDelta, target);
}

function normalizeHeading(heading: number): number {
  return ((heading % FULL_TURN) + FULL_TURN) % FULL_TURN;
}
