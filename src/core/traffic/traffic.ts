import { crash, HARMLESS_IMPACT_SPEED, isCausedByFirst, type CrashCar } from '../car/crash';
import { NO_DAMAGE } from '../car/damage';
import type { CarState } from '../car/types';
import { TILE_SIDE, tileCenterToWorld, type Vec2 } from '../iso';
import type { CityMap } from '../map/cityMap';
import { driveOnLane, poseOnRoute, startDriving } from './laneDriving';
import { buildLaneNetwork, type LaneNetwork, type LaneNode } from './laneNetwork';
import { toObstacle } from './obstacles';
import type { Random } from './random';
import { comeToRest, isPlainRoad, returnToLane } from './recovery';
import { TRAFFIC_KINDS, type TrafficKind } from './trafficKinds';
import type { Surroundings, TrafficVehicle } from './trafficVehicle';

export const TRAFFIC_RULES = {
  /** Vehicles for each road tile at full density: one every seven car lengths in each lane. */
  fullDensity: 0.16,
  defaultDensity: 0.5,
  /** Room left around a vehicle that appears. */
  spawnGap: TILE_SIDE * 1.6,
  /** A vehicle that cannot find its way for this long starts elsewhere, once out of sight. */
  lostSeconds: 12,
} as const;

/** Everyone else on the roads of one map. */
export interface Traffic {
  map: CityMap;
  network: LaneNetwork;
  vehicles: readonly TrafficVehicle[];
  nextId: number;
}

export interface TrafficStep {
  traffic: Traffic;
  /** The players' cars after any crash with the traffic, in the order in which they were given. */
  playerCars: readonly CarState[];
  /** Whether each player drove into someone, rather than the other way round. */
  haveCausedCrash: readonly boolean[];
}

export function createTraffic(map: CityMap): Traffic {
  return { map, network: buildLaneNetwork(map), vehicles: [], nextId: 0 };
}

/**
 * Adds or removes vehicles to reach the density, from 0 to 1. New ones appear only where
 * `mayAppearAt` allows it.
 */
export function withDensity(
  traffic: Traffic,
  density: number,
  random: Random,
  mayAppearAt: (point: Vec2) => boolean,
): Traffic {
  const { roadTileCount } = traffic.network;
  const wanted = Math.round(density * TRAFFIC_RULES.fullDensity * roadTileCount);
  let { nextId } = traffic;
  const vehicles = traffic.vehicles.slice(0, wanted);
  while (vehicles.length < wanted) {
    const vehicle = spawn(nextId, rarestKind(vehicles), traffic, vehicles, random, mayAppearAt);
    if (!vehicle) break;
    vehicles.push(vehicle);
    nextId++;
  }
  return { ...traffic, vehicles, nextId };
}

export function stepTraffic(
  traffic: Traffic,
  players: readonly CrashCar[],
  dt: number,
  random: Random,
  isInSight: (point: Vec2) => boolean,
): TrafficStep {
  const moved = moveVehicles(traffic, players, dt, random);
  const crashed = resolveCrashes(moved, players, traffic.map);
  const isOutOfSight = (point: Vec2) => !isInSight(point);
  const vehicles = crashed.vehicles.map((vehicle) => {
    if (!isLost(vehicle) || isInSight(vehicle.car.position)) return vehicle;
    const { id, kind } = vehicle;
    return spawn(id, kind, traffic, crashed.vehicles, random, isOutOfSight) ?? vehicle;
  });
  const { playerCars, haveCausedCrash } = crashed;
  return { traffic: { ...traffic, vehicles }, playerCars, haveCausedCrash };
}

function moveVehicles(
  { network, map, vehicles }: Traffic,
  players: readonly CrashCar[],
  dt: number,
  random: Random,
): TrafficVehicle[] {
  const driving = vehicles.map(({ mode }) => mode).filter((mode) => mode.type === 'driving');
  const crossings = driving.flatMap(({ crossing }) => crossing ?? []);
  const around: Surroundings = {
    network,
    world: map,
    obstacles: [
      ...players.map((player) => toObstacle(player)),
      ...vehicles.map(({ id, car, kind }) => toObstacle({ car, spec: kind.spec }, id)),
    ],
    strayIds: new Set(vehicles.filter(({ mode }) => mode.type !== 'driving').map(({ id }) => id)),
    crossings,
    waiting: driving.flatMap(({ waiting }) => waiting ?? []),
    random,
  };
  return vehicles.map((vehicle) => {
    const moved = moveVehicle(vehicle, dt, around);
    // Those that decide later in the same step must see that the junction is taken.
    const entered = moved.mode.type === 'driving' ? moved.mode.crossing : undefined;
    if (entered && !crossings.includes(entered)) crossings.push(entered);
    return moved;
  });
}

function moveVehicle(
  { mode, ...vehicle }: TrafficVehicle,
  dt: number,
  around: Surroundings,
): TrafficVehicle {
  switch (mode.type) {
    case 'driving':
      return driveOnLane({ ...vehicle, mode }, dt, around);
    case 'knocked':
      return comeToRest({ ...vehicle, mode }, dt, around);
    case 'returning':
      return returnToLane({ ...vehicle, mode }, dt, around);
  }
}

function resolveCrashes(
  moved: readonly TrafficVehicle[],
  players: readonly CrashCar[],
  map: CityMap,
): Omit<TrafficStep, 'traffic'> & { vehicles: TrafficVehicle[] } {
  const vehicles = [...moved];
  for (let i = 0; i < vehicles.length; i++) {
    for (let j = i + 1; j < vehicles.length; j++) {
      [vehicles[i], vehicles[j]] = crashVehicles(vehicles[i]!, vehicles[j]!, map);
    }
  }
  // Last, so that nothing the players see overlaps their cars.
  const results = players.map((player) => crashIntoTraffic(player, vehicles, map));
  return {
    vehicles,
    playerCars: results.map(({ car }) => car),
    haveCausedCrash: results.map(({ hasCausedCrash }) => hasCausedCrash),
  };
}

/** Updates the `vehicles` that the player ran into. */
function crashIntoTraffic(player: CrashCar, vehicles: TrafficVehicle[], map: CityMap) {
  let { car } = player;
  let hasCausedCrash = false;
  for (const [i, vehicle] of vehicles.entries()) {
    const crashed = crash({ ...player, car }, toCrashCar(vehicle), map);
    if (!crashed) continue;
    car = crashed.cars[0];
    hasCausedCrash ||= isCausedByFirst(crashed);
    vehicles[i] = knock(vehicle, crashed.cars[1]);
  }
  return { car, hasCausedCrash };
}

function crashVehicles(
  a: TrafficVehicle,
  b: TrafficVehicle,
  map: CityMap,
): [TrafficVehicle, TrafficVehicle] {
  // Drivers who follow their lanes keep clear of each other by themselves.
  if (isDriving(a) && isDriving(b)) return [a, b];
  const crashed = crash(toCrashCar(a), toCrashCar(b), map);
  if (!crashed) return [a, b];
  if (crashed.impactSpeed > HARMLESS_IMPACT_SPEED) {
    return [knock(a, crashed.cars[0]), knock(b, crashed.cars[1])];
  }
  // Two cars that rub against each other while one makes its way back do not start all over.
  const nudged = crash(toFirmCar(a), toFirmCar(b), map)?.cars ?? crashed.cars;
  return [isDriving(a) ? a : { ...a, car: nudged[0] }, isDriving(b) ? b : { ...b, car: nudged[1] }];
}

const isDriving = ({ mode }: TrafficVehicle) => mode.type === 'driving';

const toCrashCar = ({ car, kind }: TrafficVehicle): CrashCar => ({ car, spec: kind.spec });

/** A vehicle that keeps to its lane is not to be moved, so the other one has to make room. */
function toFirmCar(vehicle: TrafficVehicle): CrashCar {
  const { car, spec } = toCrashCar(vehicle);
  return { car, spec: isDriving(vehicle) ? { ...spec, mass: spec.mass * 1e6 } : spec };
}

function knock(vehicle: TrafficVehicle, car: CarState): TrafficVehicle {
  return { ...vehicle, car, mode: { type: 'knocked', restedSeconds: 0 } };
}

function isLost({ mode }: TrafficVehicle): boolean {
  switch (mode.type) {
    case 'driving':
      return mode.blockedSeconds > TRAFFIC_RULES.lostSeconds;
    case 'returning':
      return mode.elapsedSeconds > TRAFFIC_RULES.lostSeconds;
    case 'knocked':
      return false;
  }
}

/** The kind that is furthest behind its share, so that even a few vehicles are a good mix. */
function rarestKind(vehicles: readonly TrafficVehicle[]): TrafficKind {
  const crowding = (kind: TrafficKind) =>
    (vehicles.filter((vehicle) => vehicle.kind === kind).length + 0.5) / kind.share;
  return TRAFFIC_KINDS.reduce((a, b) => (crowding(b) < crowding(a) ? b : a));
}

function spawn(
  id: number,
  kind: TrafficKind,
  { network }: Traffic,
  others: readonly TrafficVehicle[],
  random: Random,
  mayAppearAt: (point: Vec2) => boolean,
): TrafficVehicle | undefined {
  const isFree = (node: LaneNode): boolean => {
    const { x, y } = tileCenterToWorld(node);
    const hasRoom = others.every(
      ({ id: otherId, car: { position } }) =>
        otherId === id || Math.hypot(position.x - x, position.y - y) > TRAFFIC_RULES.spawnGap,
    );
    return hasRoom && isPlainRoad(node) && mayAppearAt({ x, y });
  };
  const free = network.nodes.filter(isFree);
  const node = free[Math.floor(random() * free.length)];
  if (!node) return undefined;
  const mode = startDriving(node, TILE_SIDE / 2);
  return { id, kind, car: poseOnRoute(mode, kind, kind.cruiseSpeed / 2, NO_DAMAGE), mode };
}

/**
 * Takes over how the vehicles move after they ran into something light, e.g. a lamp post, given
 * in the order of the vehicles. A driver on a lane only slows down, unless the hit was hard.
 */
export function withPushedCars(traffic: Traffic, cars: readonly CarState[]): Traffic {
  if (traffic.vehicles.every(({ car }, i) => car === cars[i])) return traffic;
  const vehicles = traffic.vehicles.map((vehicle, i) => pushVehicle(vehicle, cars[i]!));
  return { ...traffic, vehicles };
}

function pushVehicle(vehicle: TrafficVehicle, car: CarState): TrafficVehicle {
  if (car === vehicle.car) return vehicle;
  if (!isDriving(vehicle)) return { ...vehicle, car };
  const speedChange = Math.hypot(car.speed - vehicle.car.speed, car.sideSpeed);
  if (speedChange > HARMLESS_IMPACT_SPEED) return knock(vehicle, car);
  const { damage } = car;
  return { ...vehicle, car: { ...vehicle.car, speed: Math.max(0, car.speed), damage } };
}
