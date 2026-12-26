import { describe, expect, it } from 'vitest';
import { createCar } from '../car/carPhysics';
import { PICKUP, VAN } from '../car/carSpec';
import { HANDS_OFF } from '../car/input';
import type { CarState } from '../car/types';
import { headingToVector, tileCenterToWorld } from '../iso';
import { parseLevel } from '../map/level';
import { parseProps } from '../props/propCatalogue';
import { seededRandom } from '../traffic/random';
import { parseWorldElements } from '../world/elements';
import { readElementsFile, readMapFile, readPropsFile } from '../world/worldFiles';
import { createCity, resetCity, stepCity, withTrafficAround, type City, type Driver } from './city';

const FRAME = 1 / 60;
const { legend } = parseWorldElements(readElementsFile());
const level = parseLevel(readMapFile('zielona-dolina.json'), legend, parseProps(readPropsFile()));
const emptyCity = createCity(level);
const anywhere = () => true;

/** On a long straight, `metres` world pixels further along it. */
function onStraight(along: number, speed = 0): CarState {
  const { x, y } = tileCenterToWorld({ col: 24, row: 17 });
  const forward = headingToVector(-Math.PI / 4);
  const position = { x: x + forward.x * along, y: y + forward.y * along };
  return { ...createCar(position, -Math.PI / 4), speed };
}

const coasting = (car: CarState, spec = PICKUP): Driver => ({ car, spec, input: HANDS_OFF });
const step = (drivers: readonly Driver[], city = emptyCity) =>
  stepCity(city, drivers, FRAME, seededRandom(1), anywhere);

describe('stepCity', () => {
  it('drives each player with their own input', () => {
    const drivers = [
      { ...coasting(onStraight(0)), input: { ...HANDS_OFF, accelerate: true } },
      coasting(onStraight(400)),
    ];
    const { cars } = step(drivers);
    expect(cars[0]!.speed).toBeGreaterThan(0);
    expect(cars[1]!.speed).toBe(0);
  });

  it.each([
    { order: 'first', culprit: 0 },
    { order: 'second', culprit: 1 },
  ])('blames the player who drives into another, listed $order', ({ culprit }) => {
    const gap = (PICKUP.length + VAN.length) / 2 - 4;
    const ramming = coasting(onStraight(0, 400));
    const parked = coasting(onStraight(gap), VAN);
    const drivers = culprit === 0 ? [ramming, parked] : [parked, ramming];
    const { cars, haveCausedCrash } = step(drivers);
    expect(haveCausedCrash).toEqual([culprit === 0, culprit === 1]);
    expect(cars[culprit]!.speed).toBeLessThan(400);
    expect(cars[1 - culprit]!.speed).toBeGreaterThan(0);
  });

  it('shares knocked over props between the players', () => {
    const [prop] = emptyCity.props;
    const { x, y } = prop!.body.position;
    const ramming = coasting({ ...createCar({ x: x - PICKUP.length / 2, y }, 0), speed: 500 });
    const { city } = step([coasting(onStraight(0)), ramming]);
    expect(city.props[0]!.phase).not.toBe('placed');
  });
});

describe('resetCity', () => {
  it('never gives the id of a vehicle that is gone to another one', () => {
    const fill = (city: City) => withTrafficAround(city, 0.5, [], seededRandom(1));
    const idsIn = ({ traffic }: City) => traffic.vehicles.map(({ id }) => id);
    const before = fill(emptyCity);
    const after = fill(resetCity(before, level));
    expect(idsIn(after).filter((id) => idsIn(before).includes(id))).toEqual([]);
  });
});

describe('withTrafficAround', () => {
  it('leaves room around every player', () => {
    const cars = [onStraight(0), onStraight(900)];
    const { vehicles } = withTrafficAround(emptyCity, 1, cars, seededRandom(1)).traffic;
    expect(vehicles.length).toBeGreaterThan(20);
    for (const { car } of vehicles) {
      for (const { position } of cars) {
        const distance = Math.hypot(car.position.x - position.x, car.position.y - position.y);
        expect(distance).toBeGreaterThan(300);
      }
    }
  });
});
