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
  /** Heading change per second with full lock at or above `fullSteeringSpeed`. */
  steeringRate: 2.6,
  /** Below this speed steering is proportionally weaker, so a parked car cannot spin. */
  fullSteeringSpeed: 90,
  /** Fraction of speed kept, in the opposite direction, after hitting a wall head-on. */
  collisionBounce: 0.2,
  /** Speed lost per second, as a fraction, while scraping along a wall. */
  wallScrapeDrag: 1.5,
  carLength: 72,
  carWidth: 32,
  /** Longer frames (tab switches, hitches) are cut short to keep the simulation stable. */
  maxFrameDt: 0.05,
  maxSubstepDt: 1 / 120,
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

/** Points along the car's outline (corners and edge midpoints) used for collision. */
export function footprint({ position, heading }: CarState): Vec2[] {
  const forward = headingToVector(heading);
  const left = { x: forward.y, y: -forward.x };
  const halfLength = CAR_TUNING.carLength / 2;
  const halfWidth = CAR_TUNING.carWidth / 2;
  const offsets: [along: number, across: number][] = [
    [1, 1],
    [1, 0],
    [1, -1],
    [0, -1],
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, 1],
  ];
  return offsets.map(([along, across]) => ({
    x: position.x + forward.x * along * halfLength + left.x * across * halfWidth,
    y: position.y + forward.y * along * halfLength + left.y * across * halfWidth,
  }));
}

export function speedToKmh(speed: number): number {
  return (speed / CAR_TUNING.pixelsPerMetre) * 3.6;
}

function substep(car: CarState, input: CarInput, dt: number, world: CollisionWorld): CarState {
  const speed = nextSpeed(car.speed, input, dt);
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

  const scrapedSpeed = speed * Math.max(0, 1 - CAR_TUNING.wallScrapeDrag * dt);
  const slides = [moved({ x: displacement.x, y: 0 }), moved({ x: 0, y: displacement.y })]
    .filter((slide) => slide.position.x !== car.position.x || slide.position.y !== car.position.y)
    .sort((a, b) => slideLength(b, car) - slideLength(a, car));
  const slide = slides.find(fits);
  if (slide) return { ...slide, speed: scrapedSpeed };

  const bouncedSpeed = -speed * CAR_TUNING.collisionBounce;
  const rotatedInPlace = { position: car.position, heading, speed: bouncedSpeed };
  if (fits(rotatedInPlace)) return rotatedInPlace;
  return { ...car, speed: bouncedSpeed };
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
