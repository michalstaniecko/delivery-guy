import { add, normalizeHeading, scale, subtract } from '../car/carBody';
import { withDamage, type Damage } from '../car/damage';
import type { CarState } from '../car/types';
import { TILE_SIDE, type Vec2 } from '../iso';
import { mayEnter, roomTakenAtExit, type WaitingCrossing } from './junctions';
import type { Lane, LaneNode, Turn } from './laneNetwork';
import { findBlockage, type Blockage } from './obstacles';
import { easedPointOnRoute, extendRoute, pointOnRoute, routeLength, type Route } from './route';
import type { TrafficKind } from './trafficKinds';
import type { Driving, Surroundings, TrafficVehicle } from './trafficVehicle';

const DRIVING = {
  /** Share of the brakes used in normal driving. */
  gentleBraking: 0.5,
  /** Bumper to bumper, when standing in a queue. */
  queueGap: 24,
  /** Between the bumper of a waiting vehicle and the junction. */
  stopLineGap: 8,
  /** Long enough for braking, the widest junction and the room to leave it. */
  plannedRoute: TILE_SIDE * 8,
  /** Decides whether to enter a junction this far before it would have to brake for it. */
  decisionMargin: 50,
  /** Slower cars at the way out of a junction would leave the vehicle standing in the middle. */
  flowingSpeed: 60,
  /** Seconds for the drift from the lane to shrink to about a third. */
  driftFade: 0.35,
  /** The wheels begin to turn this far before the vehicle's middle reaches a bend. */
  turnInDistance: 65,
} as const;

const TURN_SPEEDS: Readonly<Record<Turn, number>> = {
  straight: Infinity,
  right: 105,
  left: 160,
  back: 70,
};

const NO_DRIFT: Driving['drift'] = { offset: { x: 0, y: 0 }, heading: 0 };

/** Puts a vehicle on a lane, from where it drives on. */
export function startDriving(node: LaneNode, distance: number): Driving {
  const straight = node.exits.find(({ turn }) => turn === 'straight') ?? node.exits[0]!;
  return { type: 'driving', route: [straight], distance, drift: NO_DRIFT, blockedSeconds: 0 };
}

export function driveOnLane(
  vehicle: TrafficVehicle<Driving>,
  dt: number,
  around: Surroundings,
): TrafficVehicle<Driving> {
  const { kind, car, mode } = vehicle;
  const { length } = kind.spec;
  const damagedSpec = withDamage(kind.spec, car.damage);
  const { acceleration, brakeDeceleration } = damagedSpec;
  const speedShare = damagedSpec.maxForwardSpeed / kind.spec.maxForwardSpeed;
  const planned = mode.distance + length / 2 + DRIVING.plannedRoute;
  const route = extendRoute(mode.route, planned, around.random);
  const braking = brakeDeceleration * DRIVING.gentleBraking;
  const front = mode.distance + length / 2;

  const blockage = findBlockageAhead(
    vehicle,
    route,
    front,
    brakingDistance(car.speed, braking),
    around,
  );
  const junction = approachJunction(vehicle, route, front, braking, dt, around);
  const speedLimit = Math.min(
    kind.cruiseSpeed * speedShare,
    turnSpeedLimit(route, mode.distance, braking),
    speedToStopWithin(blockage ? blockage.distance - DRIVING.queueGap : Infinity, braking),
    speedToStopWithin(junction.stopDistance, braking),
  );
  const speed =
    speedLimit > car.speed
      ? Math.min(speedLimit, car.speed + acceleration * dt)
      : Math.max(speedLimit, car.speed - brakeDeceleration * dt);

  const isStuck = blockage !== undefined && speed < 1 && isStray(blockage, around);
  const moved: Driving = {
    ...mode,
    route,
    distance: mode.distance + speed * dt,
    drift: fadeDrift(mode.drift, dt),
    crossing: junction.crossing,
    waiting: junction.waiting,
    blockedSeconds: isStuck ? mode.blockedSeconds + dt : 0,
  };
  return {
    ...vehicle,
    car: poseOnRoute(moved, kind, speed, car.damage),
    mode: forgetPassedLanes(moved, kind),
  };
}

function isStray({ obstacle }: Blockage, { strayIds }: Surroundings): boolean {
  return obstacle.vehicleId !== undefined && strayIds.has(obstacle.vehicleId);
}

/**
 * Each axle follows the lane, so a long vehicle cuts corners as it would in reality. That already
 * softens its turns, so its axles need less easing than those of a short one.
 */
export function poseOnRoute(
  { route, distance, drift }: Pick<Driving, 'route' | 'distance' | 'drift'>,
  { spec }: TrafficKind,
  speed: number,
  damage: Damage,
): CarState {
  const easing = 2 * (DRIVING.turnInDistance - spec.axleOffset);
  const frontAxle = easedPointOnRoute(route, distance + spec.axleOffset, easing);
  const rearAxle = easedPointOnRoute(route, distance - spec.axleOffset, easing);
  const along = subtract(frontAxle, rearAxle);
  return {
    position: add(scale(add(frontAxle, rearAxle), 0.5), drift.offset),
    heading: normalizeHeading(Math.atan2(-along.y, along.x) + drift.heading),
    speed,
    sideSpeed: 0,
    spin: 0,
    damage,
  };
}

function fadeDrift({ offset, heading }: Driving['drift'], dt: number): Driving['drift'] {
  const kept = Math.exp(-dt / DRIVING.driftFade);
  return { offset: scale(offset, kept), heading: heading * kept };
}

function forgetPassedLanes(mode: Driving, { spec }: TrafficKind): Driving {
  const { route, distance } = mode;
  const crossing = hasLeftCrossing(mode, distance - spec.length / 2) ? undefined : mode.crossing;
  const [first, ...rest] = route;
  // The pose depends on the lanes behind for as long as the vehicle straightens up.
  const isNeeded = distance - DRIVING.turnInDistance <= first!.length;
  if (rest.length === 0 || isNeeded) return { ...mode, crossing };
  return { ...mode, route: rest, distance: distance - first!.length, crossing };
}

function hasLeftCrossing({ route, crossing }: Driving, rear: number): boolean {
  if (!crossing) return false;
  const lastLane = route.lastIndexOf(crossing.lanes.at(-1)!);
  return rear > routeLength(route.slice(0, lastLane + 1));
}

function brakingDistance(speed: number, braking: number): number {
  return speed ** 2 / (2 * braking);
}

function speedToStopWithin(distance: number, braking: number): number {
  return distance < 1 ? 0 : Math.sqrt(2 * braking * distance);
}

function turnSpeedLimit(route: Route, distance: number, braking: number): number {
  let limit = Infinity;
  let start = 0;
  for (const { turn, length } of route) {
    const isTurning = start + length > distance - DRIVING.turnInDistance;
    const remaining = Math.max(0, start - DRIVING.turnInDistance - distance);
    if (isTurning)
      limit = Math.min(limit, Math.hypot(TURN_SPEEDS[turn], speedOver(remaining, braking)));
    start += length;
  }
  return limit;
}

const speedOver = (distance: number, braking: number) => Math.sqrt(2 * braking * distance);

function findBlockageAhead(
  { id, kind }: TrafficVehicle,
  route: Route,
  front: number,
  stoppingDistance: number,
  { obstacles }: Pick<Surroundings, 'obstacles'>,
): Blockage | undefined {
  const pointAt = (distance: number): Vec2 => pointOnRoute(route, front + distance);
  const others = obstacles.filter(({ vehicleId }) => vehicleId !== id);
  const reach = stoppingDistance + DRIVING.queueGap * 2;
  return findBlockage(pointAt, reach, kind.spec.width, others);
}

interface JunctionPlan extends Pick<Driving, 'crossing' | 'waiting'> {
  stopDistance: number;
}

/** Enters a junction only once the way through it is free and there is room to leave it. */
function approachJunction(
  vehicle: TrafficVehicle<Driving>,
  route: Route,
  front: number,
  braking: number,
  dt: number,
  around: Surroundings,
): JunctionPlan {
  const { id, car, kind, mode } = vehicle;
  const { crossing } = mode;
  const next = findNextCrossing(route, front);
  if (crossing || !next) return { stopDistance: Infinity, crossing };
  const stopDistance = next.start - front - DRIVING.stopLineGap;
  if (stopDistance > brakingDistance(car.speed, braking) + DRIVING.decisionMargin) {
    return { stopDistance };
  }
  const wanted: WaitingCrossing = {
    vehicleId: id,
    junction: next.junction,
    lanes: next.lanes,
    roomNeeded: kind.spec.length + DRIVING.queueGap,
    waitedSeconds: (mode.waiting?.waitedSeconds ?? 0) + dt,
  };
  const room = wanted.roomNeeded + roomTakenAtExit(wanted, around.crossings);
  const standing = around.obstacles.filter(
    ({ vehicleId, speed }) => vehicleId !== id && speed < DRIVING.flowingSpeed,
  );
  const exitPoint = (distance: number) => pointOnRoute(route, next.end + distance);
  if (findBlockage(exitPoint, room, kind.spec.width, standing)) return { stopDistance };
  if (!mayEnter(wanted, around.crossings, around.waiting)) return { stopDistance, waiting: wanted };
  return { stopDistance: Infinity, crossing: wanted };
}

interface NextCrossing {
  junction: number;
  lanes: readonly Lane[];
  start: number;
  end: number;
}

function findNextCrossing(route: Route, front: number): NextCrossing | undefined {
  let start = 0;
  for (const [i, { from, length }] of route.entries()) {
    const { junction } = from;
    if (junction !== undefined && start >= front - DRIVING.stopLineGap) {
      const onwards = route.slice(i);
      const exit = onwards.findIndex((lane) => lane.from.junction !== junction);
      const lanes = exit === -1 ? onwards : onwards.slice(0, exit);
      return { junction, lanes, start, end: start + lanes.reduce((sum, l) => sum + l.length, 0) };
    }
    start += length;
  }
  return undefined;
}
