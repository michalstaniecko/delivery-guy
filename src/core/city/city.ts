import { stepCar } from '../car/carPhysics';
import { crash, isCausedByFirst, isCausedBySecond, type CrashCar } from '../car/crash';
import type { CarInput, CarState } from '../car/types';
import type { Vec2 } from '../iso';
import type { CityMap } from '../map/cityMap';
import type { Level } from '../map/level';
import { createProps, stepProps, type StreetProp } from '../props/streetProps';
import type { Random } from '../traffic/random';
import {
  createTraffic,
  stepTraffic,
  withDensity,
  withPushedCars,
  type Traffic,
} from '../traffic/traffic';

/** Traffic does not appear closer than this to a player's car. */
const CLEAR_AROUND_PLAYERS = 300;

/** Everything on a map that moves or can be moved, apart from the players' cars. */
export interface City {
  traffic: Traffic;
  props: readonly StreetProp[];
}

/** A player's car with what the player does to it. */
export interface Driver extends CrashCar {
  input: CarInput;
}

export interface CityStep {
  city: City;
  /** The players' cars, in the order in which the drivers were given. */
  cars: readonly CarState[];
  /** Whether each player drove into someone, rather than the other way round. */
  haveCausedCrash: readonly boolean[];
}

export function createCity({ map, props }: Pick<Level, 'map' | 'props'>): City {
  return { traffic: createTraffic(map), props: createProps(props) };
}

/** Clears the roads and puts the props back; vehicles that come later still get ids of their own. */
export function resetCity({ traffic }: City, { props }: Pick<Level, 'props'>): City {
  return { traffic: { ...traffic, vehicles: [] }, props: createProps(props) };
}

/** Adds or removes vehicles to reach the density, from 0 to 1, away from the players' cars. */
export function withTrafficAround(
  city: City,
  density: number,
  cars: readonly CarState[],
  random: Random,
): City {
  const isAwayFromPlayers = ({ x, y }: Vec2) =>
    cars.every(({ position }) => Math.hypot(x - position.x, y - position.y) > CLEAR_AROUND_PLAYERS);
  return { ...city, traffic: withDensity(city.traffic, density, random, isAwayFromPlayers) };
}

/** Drives the players' cars and everyone else, and lets all that touch pass on their momentum. */
export function stepCity(
  { traffic, props }: City,
  drivers: readonly Driver[],
  dt: number,
  random: Random,
  isInSight: (point: Vec2) => boolean,
): CityStep {
  const { map } = traffic;
  const driven = drivers.map(({ car, spec, input }) => ({
    car: stepCar(car, spec, input, dt, map),
    spec,
  }));
  const bumped = crashPlayers(driven, map);
  const moved = stepTraffic(traffic, bumped.players, dt, random, isInSight);
  const players = drivers.map(({ spec }, i) => ({ car: moved.playerCars[i]!, spec }));
  const { vehicles } = moved.traffic;
  const others = vehicles.map(({ car, kind }) => ({ car, spec: kind.spec }));
  const pushed = stepProps(props, [...others, ...players], dt, map);
  return {
    city: {
      traffic: withPushedCars(moved.traffic, pushed.cars.slice(0, vehicles.length)),
      props: pushed.props,
    },
    cars: pushed.cars.slice(vehicles.length),
    haveCausedCrash: drivers.map((_, i) => bumped.culprits.has(i) || moved.haveCausedCrash[i]!),
  };
}

function crashPlayers(driven: readonly CrashCar[], map: CityMap) {
  const players = [...driven];
  const culprits = new Set<number>();
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const crashed = crash(players[i]!, players[j]!, map);
      if (!crashed) continue;
      players[i] = { ...players[i]!, car: crashed.cars[0] };
      players[j] = { ...players[j]!, car: crashed.cars[1] };
      if (isCausedByFirst(crashed)) culprits.add(i);
      if (isCausedBySecond(crashed)) culprits.add(j);
    }
  }
  return { players, culprits };
}
