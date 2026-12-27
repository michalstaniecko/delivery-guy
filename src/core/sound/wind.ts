import { groundSpeed } from '../car/carPhysics';
import type { CarState } from '../car/types';
import { clamp, type LoopMix } from './sounds';
import { sway } from './sway';

const WIND = {
  /** World pixels per second at which it is loudest. */
  loudestSpeed: 600,
  gustShare: 0.18,
  gusts: [
    [5.3, 0.6],
    [1.9, 0.4],
  ],
} as const;

/** Air and tyres, which drown out the engine of a car that goes fast. */
export function windMix(car: Pick<CarState, 'speed' | 'sideSpeed'>, seconds: number): LoopMix {
  const share = clamp(groundSpeed(car) / WIND.loudestSpeed, 0, 1);
  const gust = 1 + WIND.gustShare * sway(seconds, WIND.gusts);
  return { volume: clamp(share ** 1.5 * gust, 0, 1), rate: 0.75 + 0.4 * share };
}
