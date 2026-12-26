import { expect, it } from 'vitest';
import { combineInputs, HANDS_OFF } from './input';

it('takes a control as pressed when either device presses it', () => {
  const thumbs = { ...HANDS_OFF, accelerate: true };
  const keys = { ...HANDS_OFF, steerLeft: true };
  expect(combineInputs(thumbs, keys)).toEqual({ ...HANDS_OFF, accelerate: true, steerLeft: true });
});
