import type { CarInput } from './types';

export const HANDS_OFF: CarInput = {
  accelerate: false,
  brakeOrReverse: false,
  handbrake: false,
  steerLeft: false,
  steerRight: false,
};

/** Lets the player drive with two devices at once, e.g. a tablet with a keyboard. */
export function combineInputs(a: CarInput, b: CarInput): CarInput {
  return {
    accelerate: a.accelerate || b.accelerate,
    brakeOrReverse: a.brakeOrReverse || b.brakeOrReverse,
    handbrake: a.handbrake || b.handbrake,
    steerLeft: a.steerLeft || b.steerLeft,
    steerRight: a.steerRight || b.steerRight,
  };
}

export const HOLD_BRAKES: CarInput = { ...HANDS_OFF, handbrake: true };
