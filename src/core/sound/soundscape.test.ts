import { describe, expect, it } from 'vitest';
import { createCar, stepCar } from '../car/carPhysics';
import { HANDS_OFF } from '../car/input';
import type { CarInput, CollisionWorld } from '../car/types';
import { VEHICLE_IDS, VEHICLES } from '../car/vehicles';
import { tileCenterToWorld } from '../iso';
import type { Progress } from './progress';
import { Soundscape, type HearableGame, type Heard } from './soundscape';

const FRAME = 1 / 60;
const OPEN_GROUND: CollisionWorld = { isSolidTile: () => false };
const THROTTLE: CarInput = { ...HANDS_OFF, accelerate: true };

const parked: HearableGame = {
  round: 1,
  isRunning: true,
  car: createCar({ x: 0, y: 0 }, 0),
  vehicle: VEHICLES.pickup,
  input: HANDS_OFF,
  isOnRoad: true,
  carSeconds: FRAME,
  props: [],
  drivers: [],
  progress: undefined,
};

interface Drive {
  game: HearableGame;
  heard: Heard[];
}

/** Drives on from `game` with the real physics. */
function drive(
  soundscape: Soundscape,
  game: HearableGame,
  input: CarInput,
  seconds: number,
  world = OPEN_GROUND,
): Drive {
  let now = { ...game, input };
  const heard = Array.from({ length: Math.round(seconds / FRAME) }, () => {
    now = { ...now, car: stepCar(now.car, now.vehicle.spec, input, FRAME, world) };
    return soundscape.listen(now, FRAME);
  });
  return { game: now, heard };
}

const effectsIn = (heard: readonly Heard[]) =>
  heard.flatMap(({ cues }) => cues.map(({ effect }) => effect));
const last = (heard: readonly Heard[]) => heard.at(-1)!;

describe('Soundscape', () => {
  it.each(VEHICLE_IDS)('hears no impact however hard the %s is driven on open ground', (id) => {
    const soundscape = new Soundscape();
    const start = { ...parked, vehicle: VEHICLES[id] };
    const fast = drive(soundscape, start, THROTTLE, 3);
    const turning = { ...HANDS_OFF, steerLeft: true };
    const slide = drive(soundscape, fast.game, { ...turning, handbrake: true }, 1);
    const stop = drive(soundscape, slide.game, { ...turning, brakeOrReverse: true }, 2);
    expect(effectsIn([...fast.heard, ...slide.heard, ...stop.heard])).toEqual([]);
  });

  it('hears a wall once, a hard hit as a crash and a soft one as a bump', () => {
    const wall: CollisionWorld = { isSolidTile: (col) => col >= 8 };
    const headingAlongCols = -Math.PI / 4;
    const start = { ...parked, car: createCar({ x: 0, y: 0 }, headingAlongCols) };
    const crashed = drive(new Soundscape(), start, THROTTLE, 3, wall);
    expect(effectsIn(crashed.heard)[0]).toBe('crash');
    expect(effectsIn(crashed.heard).filter((effect) => effect === 'crash')).toHaveLength(1);

    const rightBeforeWall = tileCenterToWorld({ col: 7, row: 0 });
    const closeCar = createCar(rightBeforeWall, headingAlongCols);
    const nudged = drive(new Soundscape(), { ...parked, car: closeCar }, THROTTLE, 1, wall);
    expect(effectsIn(nudged.heard)).toContain('bump');
    expect(effectsIn(nudged.heard)).not.toContain('crash');
  });

  it('raises the engine with the speed and drops it when the gear changes', () => {
    const { heard } = drive(new Soundscape(), parked, THROTTLE, 2);
    const rates = heard.map(({ engine }) => engine.rate);
    expect(Math.max(...rates)).toBeGreaterThan(rates[0]! * 1.5);
    const isFalling = (rate: number, i: number) => i > 0 && rate < rates[i - 1]!;
    expect(rates.some(isFalling)).toBe(true);
    expect(Math.max(...heard.map(({ engine }) => engine.volume))).toBeGreaterThan(0.6);
  });

  describe.each(VEHICLE_IDS)('at the top speed of the %s', (id) => {
    const soundscape = new Soundscape();
    const accelerating = drive(soundscape, { ...parked, vehicle: VEHICLES[id] }, THROTTLE, 4);
    const cruising = drive(soundscape, accelerating.game, THROTTLE, 20);
    const ratesOf = (heard: readonly Heard[]) => heard.map(({ engine }) => engine.rate);

    it('lets the engine calm down instead of holding it at full revs', () => {
      const highest = Math.max(...ratesOf(accelerating.heard));
      expect(Math.max(...ratesOf(cruising.heard))).toBeLessThan(highest * 0.85);
      const loudest = Math.max(...accelerating.heard.map(({ engine }) => engine.volume));
      expect(Math.max(...cruising.heard.map(({ engine }) => engine.volume))).toBeLessThan(
        loudest * 0.8,
      );
    });

    it('never holds one tone for long', () => {
      const rates = ratesOf(cruising.heard);
      const window = 3 / FRAME;
      for (let start = 0; start + window <= rates.length; start += window) {
        const part = rates.slice(start, start + window);
        expect(Math.max(...part) / Math.min(...part)).toBeGreaterThan(1.03);
      }
    });

    it('pulls harder in a bend, and shifts down to pick up speed again', () => {
      const bend = drive(soundscape, cruising.game, { ...THROTTLE, steerLeft: true }, 0.5);
      expect(last(bend.heard).engine.volume).toBeGreaterThan(last(cruising.heard).engine.volume);
      const { car, vehicle } = cruising.game;
      const slowed = { ...car, speed: vehicle.spec.maxForwardSpeed * 0.75 };
      const before = last(bend.heard).engine.rate;
      const again = drive(soundscape, { ...cruising.game, car: slowed }, THROTTLE, 0.15);
      expect(last(again.heard).engine.rate).toBeGreaterThan(before * 1.1);
    });
  });

  it('hears the wind grow with the speed', () => {
    const { heard } = drive(new Soundscape(), parked, THROTTLE, 2);
    expect(heard[0]!.wind.volume).toBeLessThan(0.05);
    expect(last(heard).wind.volume).toBeGreaterThan(0.3);
  });

  it('squeals in a slide on the road, but not in a gentle bend or on grass', () => {
    const soundscape = new Soundscape();
    const { game } = drive(soundscape, parked, THROTTLE, 2);
    const slide = { ...HANDS_OFF, steerLeft: true, handbrake: true };
    expect(last(drive(soundscape, game, slide, 0.4).heard).skid.volume).toBeGreaterThan(0.3);
    const onGrass = drive(new Soundscape(), { ...game, isOnRoad: false }, slide, 0.4);
    expect(last(onGrass.heard).skid.volume).toBe(0);
    const slow = { ...parked, car: { ...parked.car, speed: 100 } };
    const bend = drive(new Soundscape(), slow, { ...HANDS_OFF, steerLeft: true }, 0.4);
    expect(last(bend.heard).skid.volume).toBe(0);
  });

  it('answers the pedals and a slide within two frames', () => {
    const soundscape = new Soundscape();
    const { game, heard } = drive(soundscape, parked, HANDS_OFF, 1);
    const started = drive(soundscape, game, THROTTLE, 2 * FRAME);
    const settled = last(drive(soundscape, started.game, THROTTLE, 0.3).heard).engine.volume;
    const idle = last(heard).engine.volume;
    expect(last(started.heard).engine.volume - idle).toBeGreaterThan(0.5 * (settled - idle));

    const sliding = { ...game, car: { ...game.car, speed: 200, sideSpeed: 260 } };
    soundscape.listen(sliding, FRAME);
    expect(soundscape.listen(sliding, FRAME).skid.volume).toBeGreaterThan(0.5);
  });

  it('falls silent while a menu stops the game, without a sudden cut', () => {
    const soundscape = new Soundscape();
    const { game, heard } = drive(soundscape, parked, THROTTLE, 1);
    const paused = { ...game, isRunning: false };
    const first = soundscape.listen(paused, FRAME);
    expect(first.engine.volume).toBeGreaterThan(0);
    expect(first.engine.volume).toBeLessThan(last(heard).engine.volume);
    for (let i = 0; i < 10; i++) soundscape.listen(paused, FRAME);
    expect(soundscape.listen(paused, FRAME).engine.volume).toBe(0);
  });

  it('does not take a new shift for a crash or a loading of parcels', () => {
    const progress: Progress = {
      parcelsOnBoard: 0,
      deliveredCount: 3,
      offenceCount: 0,
      secondsLeft: 20,
    };
    const soundscape = new Soundscape();
    const { game } = drive(soundscape, { ...parked, progress }, THROTTLE, 2);
    const anew = { ...parked, round: 2, progress: { ...progress, parcelsOnBoard: 3 } };
    expect(soundscape.listen(anew, FRAME).cues).toEqual([]);
    expect(game.car.speed).toBeGreaterThan(300);
  });

  it('does not take a car that moved on during a broken connection for a crash', () => {
    const soundscape = new Soundscape();
    const { game } = drive(soundscape, parked, THROTTLE, 2);
    soundscape.listen({ ...game, isRunning: false }, FRAME);
    expect(soundscape.listen(parked, FRAME).cues).toEqual([]);
  });

  it('switches the engine off at the end of the shift', () => {
    const progress: Progress = {
      ending: 'complete',
      parcelsOnBoard: 0,
      deliveredCount: 3,
      offenceCount: 0,
      secondsLeft: 20,
    };
    const { heard } = drive(new Soundscape(), { ...parked, progress }, HANDS_OFF, 0.5);
    expect(last(heard).engine.volume).toBe(0);
  });
});
