import type { Vec2 } from '../iso';
import { add, normalizeHeading, scale, toBody, toCarState } from './carBody';
import type { CarSpec } from './carSpec';
import { resolveCollisions } from './collisions';
import { damageFromHit, NO_DAMAGE, withDamage, type DamagedSpec } from './damage';
import { SIMULATION } from './simulation';
import { applyTyreGrip } from './tyres';
import type { CarInput, CarState, CollisionWorld } from './types';

export function createCar(position: Vec2, heading: number): CarState {
  return {
    position: { ...position },
    heading: normalizeHeading(heading),
    speed: 0,
    sideSpeed: 0,
    spin: 0,
    damage: NO_DAMAGE,
  };
}

/** Advances the car by `dt` seconds; never drives it into solid ground. */
export function stepCar(
  car: CarState,
  spec: CarSpec,
  input: CarInput,
  dt: number,
  world: CollisionWorld,
): CarState {
  const frameDt = Math.min(Math.max(dt, 0), SIMULATION.maxFrameDt);
  const substeps = Math.ceil(frameDt / SIMULATION.maxSubstepDt);
  let state = car;
  let damagedSpec = withDamage(spec, car.damage);
  for (let i = 0; i < substeps; i++) {
    const { damage } = state;
    state = substep(state, damagedSpec, input, frameDt / substeps, world);
    if (state.damage !== damage) damagedSpec = withDamage(spec, state.damage);
  }
  return state;
}

/** Speed over the ground in any direction, sliding included. */
export function groundSpeed({ speed, sideSpeed }: Pick<CarState, 'speed' | 'sideSpeed'>): number {
  return Math.hypot(speed, sideSpeed);
}

export function speedToKmh(speed: number): number {
  return (speed / SIMULATION.pixelsPerMetre) * 3.6;
}

export function kmhToSpeed(kmh: number): number {
  return (kmh / 3.6) * SIMULATION.pixelsPerMetre;
}

function substep(
  car: CarState,
  spec: DamagedSpec,
  input: CarInput,
  dt: number,
  world: CollisionWorld,
): CarState {
  const groundLimit = world.speedLimitAt?.(car.position) ?? Infinity;
  const speedLimit = groundLimit * spec.slowGroundSpeedFactor;
  const speed = slowToLimit(spec, car.speed, nextSpeed(spec, car.speed, input, dt), speedLimit, dt);
  const gripped = applyTyreGrip(toBody({ ...car, speed }, spec), spec, input, dt);
  const moved = {
    ...gripped,
    position: add(gripped.position, scale(gripped.velocity, dt)),
    heading: gripped.heading + gripped.spin * dt,
  };
  const { body, hitPoint } = resolveCollisions(gripped, moved, spec, world);
  const damage = hitPoint ? damageFromHit(car.damage, moved, body, hitPoint, spec) : car.damage;
  return toCarState(body, damage);
}

function nextSpeed(spec: CarSpec, speed: number, input: CarInput, dt: number): number {
  // Locked wheels cannot drive the car, whichever pedal is down.
  if (input.handbrake) return approach(speed, 0, lockedWheelsDeceleration(spec, input) * dt);

  const throttle = input.accelerate && !input.brakeOrReverse;
  const brakeOrReverse = input.brakeOrReverse && !input.accelerate;
  const bothPedals = input.accelerate && input.brakeOrReverse;

  if (throttle) {
    return speed < 0
      ? approach(speed, 0, spec.brakeDeceleration * dt)
      : approach(speed, spec.maxForwardSpeed, spec.acceleration * dt);
  }
  if (brakeOrReverse) {
    return speed > 0
      ? approach(speed, 0, spec.brakeDeceleration * dt)
      : approach(speed, -spec.maxReverseSpeed, spec.reverseAcceleration * dt);
  }
  if (bothPedals) return approach(speed, 0, spec.brakeDeceleration * dt);
  return approach(speed, 0, spec.rollingDrag * dt);
}

function lockedWheelsDeceleration(spec: CarSpec, input: CarInput): number {
  return input.brakeOrReverse
    ? Math.max(spec.brakeDeceleration, spec.handbrakeDeceleration)
    : spec.handbrakeDeceleration;
}

/** Keeps `wanted` within the limit, easing a car that arrives faster down to it. */
function slowToLimit(
  spec: CarSpec,
  current: number,
  wanted: number,
  limit: number,
  dt: number,
): number {
  if (Math.abs(wanted) <= limit) return wanted;
  const slowed = Math.abs(current) - spec.slowGroundDeceleration * dt;
  return Math.sign(wanted) * Math.min(Math.abs(wanted), Math.max(limit, slowed));
}

function approach(value: number, target: number, maxDelta: number): number {
  return value < target ? Math.min(value + maxDelta, target) : Math.max(value - maxDelta, target);
}
