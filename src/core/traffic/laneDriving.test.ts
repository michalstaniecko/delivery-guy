import { describe, expect, it } from 'vitest';
import { NO_DAMAGE } from '../car/damage';
import type { CarState } from '../car/types';
import { parseLevel } from '../map/level';
import { shortestTurn } from '../netplay/interpolation';
import { parseProps } from '../props/propCatalogue';
import { parseWorldElements } from '../world/elements';
import { readElementsFile, readMapFile, readPropsFile } from '../world/worldFiles';
import { driveOnLane, poseOnRoute, startDriving } from './laneDriving';
import { buildLaneNetwork, type Lane, type LaneNode, type Turn } from './laneNetwork';
import { seededRandom } from './random';
import { TRAFFIC_KINDS, type TrafficKind } from './trafficKinds';
import type { Driving, Surroundings, TrafficVehicle } from './trafficVehicle';

const FRAME = 1 / 60;
const DEGREE = Math.PI / 180;
const { legend } = parseWorldElements(readElementsFile());
const catalogue = parseProps(readPropsFile());
const { map } = parseLevel(readMapFile('zakole.json'), legend, catalogue);
const network = buildLaneNetwork(map);
const EMPTY_ROADS: Surroundings = {
  network,
  world: map,
  obstacles: [],
  strayIds: new Set(),
  crossings: [],
  waiting: [],
  random: seededRandom(1),
};

function lanesAlong(node: LaneNode, turns: readonly Turn[]): Lane[] | undefined {
  const [turn, ...later] = turns;
  if (!turn) return [];
  const lane = node.exits.find((exit) => exit.turn === turn);
  const onwards = lane && lanesAlong(lane.to, later);
  return onwards && [lane, ...onwards];
}

function routeWith(turn: Turn): Lane[] {
  const turns: Turn[] = ['straight', 'straight', turn, 'straight', 'straight'];
  for (const node of network.nodes) {
    const route = lanesAlong(node, turns);
    if (route) return route;
  }
  throw new Error(`No '${turn}' turn on the map`);
}

/** The vehicle in every frame from before the turn until after it. */
function driveThrough(turn: Turn, kind: TrafficKind): CarState[] {
  const route = routeWith(turn);
  const mode: Driving = { ...startDriving(route[0]!.from, 45), route };
  let vehicle: TrafficVehicle<Driving> = {
    id: 0,
    kind,
    car: poseOnRoute(mode, kind, kind.cruiseSpeed, NO_DAMAGE),
    mode,
  };
  const cars = [vehicle.car];
  const isPastTurn = () => !vehicle.mode.route.includes(route[2]!);
  while (!isPastTurn()) {
    vehicle = driveOnLane(vehicle, FRAME, EMPTY_ROADS);
    cars.push(vehicle.car);
  }
  return cars;
}

const changes = (values: readonly number[]) =>
  values.slice(1).map((value, i) => value - values[i]!);
const largest = (values: readonly number[]) => Math.max(...values.map(Math.abs));

describe.each(['right', 'left', 'back'] as const)('a turn %s', (turn) => {
  it.each(TRAFFIC_KINDS)('is smooth: $id', (kind) => {
    const cars = driveThrough(turn, kind);
    const turningRates = cars
      .slice(1)
      .map(({ heading }, i) => shortestTurn(cars[i]!.heading, heading) / FRAME);
    const swings = changes(turningRates).map((change) => change / FRAME);
    expect(largest(turningRates) / DEGREE).toBeLessThan(115);
    expect(largest(swings) / DEGREE).toBeLessThan(330);
  });
});
