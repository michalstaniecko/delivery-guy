import { subtract, toBody } from '../car/carBody';
import type { CarSpec } from '../car/carSpec';
import type { CarState } from '../car/types';
import { clamp, cue, type Cue } from './sounds';

const IMPACT = {
  /** Softer touches, in world pixels per second, are not heard. */
  quietest: 35,
  /** From here on, metal bends. */
  crash: 130,
  loudest: 420,
} as const;

/** Speed that something other than the driver has given to the car or taken from it. */
export function impactSpeed(before: CarState, after: CarState, spec: CarSpec, dt: number): number {
  const change = subtract(toBody(after, spec).velocity, toBody(before, spec).velocity);
  const alongLimit = spec.brakeDeceleration + spec.slowGroundDeceleration;
  const acrossLimit = spec.frontGrip + spec.rearGrip;
  const drivingLimit = Math.hypot(alongLimit, acrossLimit) * dt;
  return Math.max(0, Math.hypot(change.x, change.y) - drivingLimit);
}

export function impactCue(speed: number): Cue | undefined {
  if (speed < IMPACT.quietest) return undefined;
  const volume = 0.3 + 0.7 * clamp(speed / IMPACT.loudest, 0, 1);
  return cue(speed < IMPACT.crash ? 'bump' : 'crash', { volume });
}
