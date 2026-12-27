import type { VehicleId } from '../car/vehicles';

/** Played once; each is a file in `public/assets/sounds`. */
export const EFFECTS = [
  'click',
  'crash',
  'bump',
  'clang',
  'clatter',
  'horn',
  'load',
  'deliver',
  'offence',
  'tick',
  'go',
  'shift-complete',
  'shift-over',
] as const;
export type Effect = (typeof EFFECTS)[number];

/** Repeated without a seam for as long as they are heard. */
export type Loop = `engine-${VehicleId}` | 'skid' | 'wind';

export type SoundId = Effect | Loop;

/** How a loop sounds right now; silent at volume 0. */
export interface LoopMix {
  volume: number;
  /** Speed of the playback, and with it the pitch. */
  rate: number;
}

/** A sound that starts now. */
export interface Cue {
  effect: Effect;
  volume: number;
  /** From -1 on the left to 1 on the right. */
  pan: number;
  rate: number;
}

export function cue(effect: Effect, { volume = 1, pan = 0, rate = 1 }: Partial<Cue> = {}): Cue {
  return { effect, volume, pan, rate };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Moves toward the target by at most `step`, as sudden jumps in a loop are heard as clicks. */
export function glide(value: number, target: number, step: number): number {
  return clamp(target, value - step, value + step);
}
