import type { CarSpec } from '../car/carSpec';
import type { CarInput, CarState } from '../car/types';
import { clamp, glide, type LoopMix } from './sounds';

export const ENGINE = {
  /** Shares of the top speed at which the gearbox shifts up. */
  gearTops: [0.2, 0.4, 0.66, 1],
  idleRevs: 0.16,
  /** Shares of the full range per second. */
  revsPerSecond: 6,
  /** The throttle is heard as soon as the pedal goes down. */
  loadPerSecond: 30,
} as const;

/** What the engine does, both from 0 to 1. */
export interface EngineState {
  revs: number;
  /** How far the throttle is open. */
  load: number;
}

export const IDLING: EngineState = { revs: ENGINE.idleRevs, load: 0 };

/** The simulation has no gears, so they are made up here from the speed. */
export function stepEngine(
  engine: EngineState,
  { speed }: Pick<CarState, 'speed'>,
  spec: Pick<CarSpec, 'maxForwardSpeed' | 'maxReverseSpeed'>,
  input: CarInput,
  dt: number,
): EngineState {
  const isReversing = speed < 0;
  const isThrottleOpen =
    !input.handbrake &&
    (isReversing ? input.brakeOrReverse : input.accelerate) &&
    !(input.accelerate && input.brakeOrReverse);
  const revs = isReversing
    ? -speed / spec.maxReverseSpeed
    : revsInGear(speed / spec.maxForwardSpeed);
  return {
    revs: glide(engine.revs, clamp(revs, ENGINE.idleRevs, 1), ENGINE.revsPerSecond * dt),
    load: glide(engine.load, isThrottleOpen ? 1 : 0, ENGINE.loadPerSecond * dt),
  };
}

export function engineMix({ revs, load }: EngineState): LoopMix {
  return { volume: 0.3 + 0.25 * revs + 0.35 * load, rate: 0.5 + 1.05 * revs + 0.05 * load };
}

function revsInGear(speedShare: number): number {
  const gearTop = ENGINE.gearTops.find((top) => speedShare <= top) ?? 1;
  return speedShare / gearTop;
}
