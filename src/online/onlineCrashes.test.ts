import { describe, expect, it } from 'vitest';
import { carCorners } from '../core/car/carBody';
import { createCar } from '../core/car/carPhysics';
import { isDamaged } from '../core/car/damage';
import { HANDS_OFF } from '../core/car/input';
import type { CarState } from '../core/car/types';
import { VEHICLES } from '../core/car/vehicles';
import { headingToVector } from '../core/iso';
import { readTestLevel } from '../core/match/testLevel';
import { distanceBetween } from '../core/netplay/interpolation';
import { separationOf } from '../core/polygon';
import type { TrafficVehicle } from '../core/traffic/trafficVehicle';
import { DistantMatch, type Line } from './distantMatch';
import type { CityFrame } from './OnlineCity';

const GAS = { ...HANDS_OFF, accelerate: true };
const { spec } = VEHICLES.pickup;
const level = readTestLevel();
const NEARBY = 200;
/** Until the browser has heard of the new place of the car and drawn it there. */
const SETTLING_STEPS = 12;

const LINES: Readonly<Record<string, Line>> = {
  'a line next door': { delaySeconds: 0.005, jitterSeconds: 0 },
  'an ordinary line': { delaySeconds: 0.03, jitterSeconds: 0.01 },
  'a mobile network': { delaySeconds: 0.06, jitterSeconds: 0.03 },
  'a distant server': { delaySeconds: 0.12, jitterSeconds: 0.04 },
};

const headOn = ({ car }: TrafficVehicle) => beside(car, 420, car.heading + Math.PI, 300);
const fromBehind = ({ car }: TrafficVehicle) => beside(car, -170, car.heading, 420);

function beside({ position, heading }: CarState, along: number, myHeading: number, speed: number) {
  const { x, y } = headingToVector(heading);
  const start = { x: position.x + x * along, y: position.y + y * along };
  return { ...createCar(start, myHeading), speed };
}

/** How deep the player's car is drawn inside any other vehicle. */
function drawnOverlap({ players, vehicles }: CityFrame): number {
  const me = players.get('me')!;
  const depths = vehicles
    .filter(({ car }) => distanceBetween(car.position, me.position) < NEARBY)
    .map(({ car, kind }) => separationOf(carCorners(me, spec), carCorners(car, kind.spec)).depth);
  return Math.max(0, ...depths);
}

describe.each(Object.entries(LINES))('over %s', (_, line) => {
  it.each([
    ['head-on', headOn],
    ['from behind', fromBehind],
  ])('cars crash %s where they are drawn', { timeout: 20_000 }, (_, approach) => {
    const distant = new DistantMatch(level, [{ id: 'me', vehicle: 'pickup' }], line);
    const isKnocked = () =>
      distant.match.city.traffic.vehicles.some(({ mode }) => mode.type === 'knocked');
    let crashes = 0;
    let deepest = 0;
    for (let i = 0; i < 6; i++) {
      for (let step = 0; step < 15; step++) distant.step(HANDS_OFF);
      const moving = distant.match.city.traffic.vehicles.filter(
        ({ car, mode }) => mode.type === 'driving' && car.speed > 100,
      );
      distant.putMyCar(approach(moving[(i * 7) % moving.length]!));
      for (let step = 0; step < 45; step++) {
        const frames = distant.step(GAS);
        if (step >= SETTLING_STEPS) deepest = Math.max(deepest, ...frames.map(drawnOverlap));
      }
      if (isKnocked()) crashes++;
    }
    expect(crashes).toBeGreaterThan(3);
    expect(deepest).toBeLessThan(1);
  });
});

it('everyone sees the same dents as the server', () => {
  const line = LINES['an ordinary line']!;
  const distant = new DistantMatch(level, [{ id: 'me', vehicle: 'pickup' }], line);
  for (let step = 0; step < 15; step++) distant.step(HANDS_OFF);
  const target = distant.match.city.traffic.vehicles.find(
    ({ car, mode }) => mode.type === 'driving' && car.speed > 100,
  )!;
  distant.putMyCar(headOn(target));
  for (let step = 0; step < 60; step++) distant.step(GAS);
  const frame = Array.from({ length: 60 }, () => distant.step(HANDS_OFF))
    .at(-1)!
    .at(-1)!;
  const { players, city } = distant.match;
  expect(isDamaged(players[0]!.car.damage)).toBe(true);
  expect(frame.players.get('me')!.damage).toEqual(players[0]!.car.damage);
  const damages = city.traffic.vehicles.map(({ car }) => car.damage);
  expect(damages.some(isDamaged)).toBe(true);
  expect(frame.vehicles.map(({ car }) => car.damage)).toEqual(damages);
});
