import { describe, expect, it } from 'vitest';
import { createCar, stepCar } from '../car/carPhysics';
import { HANDS_OFF } from '../car/input';
import type { CarState } from '../car/types';
import { VEHICLE_IDS, VEHICLES } from '../car/vehicles';
import { headingToVector, worldToScreen } from '../iso';
import { knobOffset, nearestButton, STICK_REACH, steerTowards } from './touchDriving';

const FRAME = 1 / 60;
const openWorld = { isSolidTile: () => false };

describe('nearestButton', () => {
  const left = { name: 'left', area: { x: 0, y: 0, width: 70, height: 70 } };
  const right = { name: 'right', area: { x: 80, y: 0, width: 70, height: 70 } };

  it.each([
    ['on a button', { x: 100, y: 30 }, right],
    ['in the gap', { x: 73, y: 30 }, left],
    ['far off the pad', { x: 300, y: -200 }, right],
  ])('finds it for a thumb %s', (_where, thumb, expected) => {
    expect(nearestButton(thumb, [left, right])).toBe(expected);
  });

  it('finds none where there are none', () => {
    expect(nearestButton({ x: 0, y: 0 }, [])).toBeUndefined();
  });
});

describe('knobOffset', () => {
  it('follows the thumb within reach and stops at the rim', () => {
    expect(knobOffset({ x: 10, y: -20 })).toEqual({ x: 10, y: -20 });
    expect(knobOffset({ x: 0, y: 500 })).toEqual({ x: 0, y: STICK_REACH });
  });
});

describe('steerTowards', () => {
  const facingRight = { heading: 0, speed: 100, spin: 0 };

  it('steers to the side the stick points to', () => {
    expect(steerTowards(facingRight, { x: 0, y: -40 }).steerLeft).toBe(true);
    expect(steerTowards(facingRight, { x: 0, y: 40 }).steerRight).toBe(true);
  });

  it('turns the shorter way across the heading where a full turn begins again', () => {
    const almostRight = { ...facingRight, heading: Math.PI * 2 - 0.3 };
    expect(steerTowards(almostRight, { x: 40, y: 0 }).steerLeft).toBe(true);
  });

  it('steers the other way in reverse, where the nose swings away', () => {
    const reversing = { ...facingRight, speed: -50 };
    expect(steerTowards(reversing, { x: 0, y: -40 }).steerRight).toBe(true);
  });

  it.each([
    ['a thumb resting in the middle', { x: 5, y: -5 }],
    ['a nose already there', { x: 40, y: 0 }],
  ])('goes straight for %s', (_why, offset) => {
    expect(steerTowards(facingRight, offset)).toEqual({ steerLeft: false, steerRight: false });
  });

  const directions = [0, 1, 2, 3, 4, 5, 6, 7].map((eighth) => (eighth * Math.PI) / 4);
  it.each(VEHICLE_IDS)('brings the %s onto any direction and keeps it there', (id) => {
    for (const wanted of directions) {
      const { x, y } = worldToScreen(headingToVector(wanted));
      const stick = { x: x * 40, y: y * 40 };
      const car = driveWithStick({ ...createCar({ x: 0, y: 0 }, 1), speed: 150 }, id, stick, 3);
      let largestError = 0;
      driveWithStick(car, id, stick, 1, ({ heading }) => {
        const error = Math.acos(Math.min(1, Math.cos(heading - wanted)));
        largestError = Math.max(largestError, error);
      });
      expect(largestError).toBeLessThan(0.15);
    }
  });
});

function driveWithStick(
  car: CarState,
  id: (typeof VEHICLE_IDS)[number],
  stick: { x: number; y: number },
  seconds: number,
  onFrame?: (car: CarState) => void,
): CarState {
  let state = car;
  for (let t = 0; t < seconds; t += FRAME) {
    // Coasts now and then, as nobody corners at full throttle.
    const input = { ...HANDS_OFF, accelerate: state.speed < 200, ...steerTowards(state, stick) };
    state = stepCar(state, VEHICLES[id].spec, input, FRAME, openWorld);
    onFrame?.(state);
  }
  return state;
}
