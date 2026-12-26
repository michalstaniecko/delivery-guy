import type { CarSpec } from '../car/carSpec';
import type { CarInput, CarState } from '../car/types';
import { clamp } from './sounds';

const SKID = {
  /** Sideways speed of the rear wheels, in world pixels per second, at which they start to squeal. */
  quietestSlip: 45,
  loudestSlip: 260,
  /** Locked wheels that still point along the way squeal less than those that slide sideways. */
  lockedShare: 0.6,
} as const;

/** How loud the tyres squeal, from 0 to 1. */
export function skidLoudness(
  { speed, sideSpeed, spin }: Pick<CarState, 'speed' | 'sideSpeed' | 'spin'>,
  { axleOffset }: Pick<CarSpec, 'axleOffset'>,
  { handbrake }: Pick<CarInput, 'handbrake'>,
): number {
  const sidewaysSlip = Math.abs(sideSpeed - spin * axleOffset);
  const lockedSlip = handbrake ? Math.abs(speed) * SKID.lockedShare : 0;
  const slip = Math.max(sidewaysSlip, lockedSlip);
  return clamp((slip - SKID.quietestSlip) / (SKID.loudestSlip - SKID.quietestSlip), 0, 1);
}
