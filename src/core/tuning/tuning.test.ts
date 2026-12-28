import { describe, expect, it } from 'vitest';
import { createCar, kmhToSpeed, stepCar } from '../car/carPhysics';
import { VEHICLE_IDS, VEHICLES } from '../car/vehicles';
import {
  changedValues,
  currentValue,
  DEFAULT_GAME_TUNING,
  defaultValue,
  isTuned,
  knobsOf,
  parseTuning,
  TUNING_GROUPS,
  tunedGame,
  tunedVehicle,
  withPace,
  withValue,
  type KnobKey,
  type Tuning,
  type TuningGroup,
} from './tuning';

const knob = (group: TuningGroup, key: KnobKey) => knobsOf(group).find((k) => k.key === key)!;
const set = (tuning: Tuning, group: TuningGroup, key: KnobKey, value: number) =>
  withValue(tuning, group, knob(group, key), value);

describe('tuning', () => {
  it('leaves the game exactly as it is when nothing is changed', () => {
    expect(tunedGame({})).toEqual(DEFAULT_GAME_TUNING);
    for (const id of VEHICLE_IDS) expect(tunedVehicle(id, {})).toEqual(VEHICLES[id]);
  });

  it('has room on both sides of every default', () => {
    for (const group of TUNING_GROUPS) {
      for (const each of knobsOf(group)) {
        const usual = defaultValue(group, each);
        const isSwitchedOff = each.switchedOnValue !== undefined && usual === 0;
        if (!isSwitchedOff) expect(usual, `${group}.${each.key}`).toBeGreaterThan(each.min);
        expect(usual, `${group}.${each.key}`).toBeLessThan(each.max);
      }
    }
  });

  it('keeps the camera low and at one height at any speed by default', () => {
    expect(defaultValue('game', knob('game', 'cameraHeight'))).toBe(85);
    expect(defaultValue('game', knob('game', 'speedZoomOut'))).toBe(0);
  });

  it('changes one car and leaves the others alone', () => {
    const tuning = set(set({}, 'van', 'maxForwardSpeed', 120), 'van', 'parcelCapacity', 9);
    const van = tunedVehicle('van', tuning);
    expect(van.spec.maxForwardSpeed).toBeCloseTo(kmhToSpeed(120));
    expect(van.parcelCapacity).toBe(9);
    expect(van.spec.acceleration).toBe(VEHICLES.van.spec.acceleration);
    expect(tunedVehicle('sport', tuning)).toEqual(VEHICLES.sport);
  });

  it('changes the game in the units of the simulation', () => {
    expect(tunedGame(set({}, 'game', 'speedZoomOut', 30)).speedZoomOut).toBeCloseTo(0.3);
    expect(tunedGame(set({}, 'game', 'cameraHeight', 150)).cameraHeight).toBeCloseTo(1.5);
  });

  it('lists what differs from the defaults', () => {
    const tuning = set({}, 'sport', 'maxForwardSpeed', 150);
    expect(changedValues(tuning)).toEqual([
      {
        group: 'sport',
        knob: knob('sport', 'maxForwardSpeed'),
        value: 150,
        defaultValue: defaultValue('sport', knob('sport', 'maxForwardSpeed')),
      },
    ]);
  });

  it('forgets a value set back to its default', () => {
    const pace = knob('game', 'pace');
    const back = withValue(set({}, 'game', 'pace', 1.5), 'game', pace, defaultValue('game', pace));
    expect(isTuned(back)).toBe(false);
  });

  it('keeps values in range and on the steps of the slider', () => {
    const pace = knob('game', 'pace');
    expect(currentValue(set({}, 'game', 'pace', 99), 'game', pace)).toBe(pace.max);
    expect(currentValue(set({}, 'game', 'pace', 1.1512), 'game', pace)).toBe(1.15);
  });
});

describe('parseTuning', () => {
  it('reads back what was saved', () => {
    const tuning = set(set({}, 'game', 'pace', 1.3), 'pickup', 'rearGrip', 30);
    expect(parseTuning(JSON.parse(JSON.stringify(tuning)))).toEqual(tuning);
  });

  it.each([null, 'fast', { game: null }, { game: { pace: 'fast' } }, { tank: { pace: 2 } }])(
    'ignores %j',
    (saved) => {
      expect(isTuned(parseTuning(saved))).toBe(false);
    },
  );
});

describe('withPace', () => {
  it('drives the same line in less time', () => {
    const { spec } = VEHICLES.sport;
    const pace = 1.5;
    const drive = (driven: typeof spec, seconds: number) => {
      const frames = 600;
      let car = createCar({ x: 0, y: 0 }, 0);
      for (let i = 0; i < frames; i++) {
        const input = {
          accelerate: true,
          brakeOrReverse: false,
          handbrake: i > 500,
          steerLeft: i > 300,
          steerRight: false,
        };
        car = stepCar(car, driven, input, seconds / frames, { isSolidTile: () => false });
      }
      return car;
    };
    const usual = drive(spec, 3);
    const quick = drive(withPace(spec, pace), 3 / pace);
    expect(quick.position.x).toBeCloseTo(usual.position.x);
    expect(quick.position.y).toBeCloseTo(usual.position.y);
    expect(quick.heading).toBeCloseTo(usual.heading);
    expect(quick.speed).toBeCloseTo(usual.speed * pace);
  });
});
