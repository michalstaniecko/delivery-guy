import { headingToVector, type Vec2 } from '../iso';
import {
  add,
  applyImpulse,
  dot,
  impulsePerSpeed,
  scale,
  subtract,
  turnLeft,
  velocityAt,
  type CarBody,
} from './carBody';
import type { CarSpec } from './carSpec';
import type { DamagedSpec } from './damage';
import type { CarInput } from './types';

/** Wheels turned square to the car would ask for an endless sideways speed. */
const MAX_WHEEL_ANGLE = Math.PI / 3;

/**
 * Tyres roll freely but resist moving sideways, each axle only up to its grip. Below
 * that limit the car follows its wheels; beyond it, the axle slides.
 */
export function applyTyreGrip(
  car: CarBody,
  spec: DamagedSpec,
  input: CarInput,
  dt: number,
): CarBody {
  const forward = headingToVector(car.heading);
  const left = turnLeft(forward);
  const speed = dot(car.velocity, forward);
  const toFrontAxle = scale(forward, spec.axleOffset);
  const frontAxle = add(car.position, toFrontAxle);
  const rearAxle = subtract(car.position, toFrontAxle);
  const rearSideSpeed = dot(velocityAt(car, rearAxle), left);

  const steeredSideSpeed = speed * Math.tan(wheelAngle(spec, speed, rearSideSpeed, input));
  const rearGrip = spec.rearGrip * rearGripShare(spec, speed, input);

  const steered = pushAxle(car, frontAxle, left, steeredSideSpeed, spec.frontGrip * dt);
  return pushAxle(steered, rearAxle, left, 0, rearGrip * dt);
}

function rearGripShare(spec: CarSpec, speed: number, input: CarInput): number {
  if (input.handbrake) return spec.rearGripWithHandbrake;
  const isBraking = input.brakeOrReverse && speed > 0;
  return isBraking ? spec.rearGripWhileBraking : 1;
}

function wheelAngle(
  spec: DamagedSpec,
  speed: number,
  rearSideSpeed: number,
  input: CarInput,
): number {
  const steer = Number(input.steerLeft) - Number(input.steerRight);
  const lock = Math.atan(
    (spec.steeringRate * spec.axleOffset * 2) / Math.max(Math.abs(speed), spec.fullLockSpeed),
  );
  const slideAngle = Math.atan2(rearSideSpeed, Math.max(speed, spec.fullLockSpeed));
  const angle = steer * lock + slideAngle * spec.countersteer + spec.steeringPull;
  return Math.max(-MAX_WHEEL_ANGLE, Math.min(MAX_WHEEL_ANGLE, angle));
}

/**
 * Pushes an axle toward the sideways speed its wheels ask for, as far as grip allows. The
 * push is square to the car, not to the wheels, so steering alone does not slow the car.
 */
function pushAxle(
  car: CarBody,
  axle: Vec2,
  left: Vec2,
  wantedSideSpeed: number,
  maxImpulse: number,
): CarBody {
  const missing = wantedSideSpeed - dot(velocityAt(car, axle), left);
  const wantedImpulse = missing * impulsePerSpeed(car, axle, left);
  const impulse = Math.max(-maxImpulse, Math.min(maxImpulse, wantedImpulse));
  return applyImpulse(car, axle, scale(left, impulse));
}
