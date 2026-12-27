import type { CarSpec } from '../car/carSpec';
import type { CarInput, CarState } from '../car/types';
import { clamp, glide, type LoopMix } from './sounds';
import { sway } from './sway';

export const ENGINE = {
  /** Shares of the top speed at which the gearbox shifts up. */
  gearTops: [0.2, 0.4, 0.66, 1],
  idleRevs: 0.16,
  /** Shares of the full range per second. */
  revsPerSecond: 6,
  /** The throttle is heard as soon as the pedal goes down. */
  loadPerSecond: 30,
} as const;

/**
 * There is nothing left to gain at top speed, so the car shifts into a long gear and the driver
 * eases off. A real one does so too, and full revs all the way would tire the ear.
 */
const CRUISE = {
  /** Share of the top speed from which the car cruises, and below which it shifts down again. */
  from: 0.95,
  until: 0.85,
  afterSeconds: 0.35,
  gearTop: 1.9,
  /** A foot on the pedal is never quite still. */
  revsSway: 0.055,
  load: 0.3,
  loadSway: 0.18,
  /** How far the pedal goes down to keep the speed in a bend. */
  loadInBend: 0.75,
  changePerSecond: 2,
  revsWaves: [
    [6.7, 0.6],
    [2.6, 0.4],
  ],
  loadWaves: [
    [9.1, 0.6],
    [3.7, 0.4],
  ],
} as const;

/** What the engine does. */
export interface EngineState {
  /** From 0 to 1. */
  revs: number;
  /** How far the throttle is open, from 0 to 1. */
  load: number;
  secondsAtTopSpeed: number;
}

export const IDLING: EngineState = { revs: ENGINE.idleRevs, load: 0, secondsAtTopSpeed: 0 };

/** The simulation has no gears, so they are made up here from the speed. */
export function stepEngine(
  engine: EngineState,
  { speed }: Pick<CarState, 'speed'>,
  spec: Pick<CarSpec, 'maxForwardSpeed' | 'maxReverseSpeed'>,
  input: CarInput,
  dt: number,
): EngineState {
  const speedShare = speed / spec.maxForwardSpeed;
  const topSpeed = isCruising(engine) ? CRUISE.until : CRUISE.from;
  const secondsAtTopSpeed = speedShare >= topSpeed ? engine.secondsAtTopSpeed + dt : 0;
  const now = { ...engine, secondsAtTopSpeed };
  const isThrottleOpen = isPressingThrottle(speed, input);
  if (isCruising(now)) return cruise(now, speedShare, isThrottleOpen, input, dt);

  const revs = speed < 0 ? -speed / spec.maxReverseSpeed : revsInGear(speedShare);
  return {
    ...now,
    revs: glide(engine.revs, clamp(revs, ENGINE.idleRevs, 1), ENGINE.revsPerSecond * dt),
    load: glide(engine.load, isThrottleOpen ? 1 : 0, ENGINE.loadPerSecond * dt),
  };
}

export function engineMix({ revs, load }: EngineState): LoopMix {
  return { volume: 0.25 + 0.2 * revs + 0.45 * load, rate: 0.5 + 1.0 * revs + 0.05 * load };
}

function isCruising({ secondsAtTopSpeed }: EngineState): boolean {
  return secondsAtTopSpeed > CRUISE.afterSeconds;
}

function cruise(
  engine: EngineState,
  speedShare: number,
  isThrottleOpen: boolean,
  { steerLeft, steerRight }: CarInput,
  dt: number,
): EngineState {
  const { secondsAtTopSpeed: seconds } = engine;
  const revs = speedShare / CRUISE.gearTop + CRUISE.revsSway * sway(seconds, CRUISE.revsWaves);
  const steadyLoad = CRUISE.load + CRUISE.loadSway * sway(seconds, CRUISE.loadWaves);
  const load = steerLeft !== steerRight ? CRUISE.loadInBend : steadyLoad;
  const change = CRUISE.changePerSecond * dt;
  return {
    ...engine,
    revs: glide(engine.revs, revs, change),
    load: isThrottleOpen
      ? glide(engine.load, load, change)
      : glide(engine.load, 0, ENGINE.loadPerSecond * dt),
  };
}

function isPressingThrottle(speed: number, input: CarInput): boolean {
  const { accelerate, brakeOrReverse, handbrake } = input;
  if (handbrake || (accelerate && brakeOrReverse)) return false;
  return speed < 0 ? brakeOrReverse : accelerate;
}

function revsInGear(speedShare: number): number {
  const gearTop = ENGINE.gearTops.find((top) => speedShare <= top) ?? 1;
  return speedShare / gearTop;
}
