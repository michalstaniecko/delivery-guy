import type { CarInput } from '../car/types';

const CONTROLS = [
  'accelerate',
  'brakeOrReverse',
  'handbrake',
  'steerLeft',
  'steerRight',
] as const satisfies readonly (keyof CarInput)[];

/** Packs the controls into one small number, one bit for each. */
export function encodeInput(input: CarInput): number {
  return CONTROLS.reduce((bits, control, i) => (input[control] ? bits | (1 << i) : bits), 0);
}

export function decodeInput(bits: number): CarInput {
  const isOn = (control: keyof CarInput) => (bits & (1 << CONTROLS.indexOf(control))) !== 0;
  return {
    accelerate: isOn('accelerate'),
    brakeOrReverse: isOn('brakeOrReverse'),
    handbrake: isOn('handbrake'),
    steerLeft: isOn('steerLeft'),
    steerRight: isOn('steerRight'),
  };
}
