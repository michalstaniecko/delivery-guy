import { add, dot, scale, subtract, turnLeft } from '../car/carBody';
import { groundSpeed, stepCar } from '../car/carPhysics';
import type { CarSpec } from '../car/carSpec';
import type { CarInput, CarState } from '../car/types';
import { headingToVector, TILE_SIDE, worldToTile, type Vec2 } from '../iso';
import { startDriving, poseOnRoute } from './laneDriving';
import type { LaneNetwork, LaneNode } from './laneNetwork';
import { findBlockage } from './obstacles';
import type { Random } from './random';
import type { TrafficKind } from './trafficKinds';
import type { Driving, Knocked, Returning, Surroundings, TrafficVehicle } from './trafficVehicle';

const RECOVERY = {
  /** The driver takes a breath before moving on. */
  restSeconds: 0.8,
  restSpeed: 8,
  restSpin: 0.15,
  returnSpeed: 110,
  /** Vehicles jammed together for this long squeeze past each other, slowly enough to do no harm. */
  patienceSeconds: 7,
  squeezeSpeed: 50,
  /** Aims this far ahead along the lane, which brings the vehicle onto it in a smooth curve. */
  aimAhead: 80,
  steeringDeadband: 0.05,
  /** Close enough to the lane to follow it again. */
  laneOffset: 14,
  laneAngle: 0.35,
  /** A vehicle that has not moved for this long tries the other way. */
  stuckSeconds: 0.7,
  reverseSeconds: { min: 0.8, max: 2 },
  lookAhead: 34,
  searchRadius: 700,
  /** Looks for another way back after this long, e.g. when circling around a lane too close by. */
  retrySeconds: 5,
  /** Adds up to this share to the effort of a way back, so that a retry finds another one. */
  indecision: 0.5,
} as const;

const HOLD_BRAKES: CarInput = {
  accelerate: false,
  brakeOrReverse: false,
  handbrake: true,
  steerLeft: false,
  steerRight: false,
};

/** Slides to a rest, and then sets off for the nearest lane. */
export function comeToRest(
  vehicle: TrafficVehicle<Knocked>,
  dt: number,
  { network, world, random }: Surroundings,
): TrafficVehicle<Knocked | Returning> {
  const car = stepCar(vehicle.car, vehicle.kind.spec, HOLD_BRAKES, dt, world);
  const isResting = groundSpeed(car) < RECOVERY.restSpeed && Math.abs(car.spin) < RECOVERY.restSpin;
  const restedSeconds = isResting ? vehicle.mode.restedSeconds + dt : 0;
  if (restedSeconds < RECOVERY.restSeconds) {
    return { ...vehicle, car, mode: { type: 'knocked', restedSeconds } };
  }
  const mode: Returning = {
    type: 'returning',
    target: chooseTarget(car, network, world, random),
    isReversing: false,
    gearSeconds: 0,
    reverseSeconds: pickReverseSeconds(random),
    elapsedSeconds: 0,
  };
  return { ...vehicle, car, mode };
}

export function returnToLane(
  vehicle: TrafficVehicle<Returning>,
  dt: number,
  around: Surroundings,
): TrafficVehicle<Returning | Driving> {
  const { kind, mode } = vehicle;
  const { target } = mode;
  const car = stepCar(vehicle.car, cautious(kind, mode), steer(vehicle, around), dt, around.world);
  const driving = joinLane(car, kind, target, around.network);
  if (driving) return { ...vehicle, car, mode: driving };

  const elapsedSeconds = mode.elapsedSeconds + dt;
  const triesOf = (seconds: number) => Math.floor(seconds / RECOVERY.retrySeconds);
  const needsTarget =
    alongLane(car.position, target) > TILE_SIDE * 1.5 ||
    triesOf(elapsedSeconds) > triesOf(mode.elapsedSeconds);
  return {
    ...vehicle,
    car,
    mode: {
      ...mode,
      ...nextGear(mode, car, dt, around.random),
      target: needsTarget ? chooseTarget(car, around.network, around.world, around.random) : target,
      elapsedSeconds,
    },
  };
}

const isImpatient = ({ elapsedSeconds }: Returning) => elapsedSeconds > RECOVERY.patienceSeconds;

function cautious({ spec }: TrafficKind, mode: Returning): CarSpec {
  const speed = isImpatient(mode) ? RECOVERY.squeezeSpeed : RECOVERY.returnSpeed;
  return {
    ...spec,
    maxForwardSpeed: speed,
    maxReverseSpeed: Math.min(speed, spec.maxReverseSpeed),
  };
}

/** Whether a vehicle may start here: even a long one must not reach into a junction ahead. */
export function isPlainRoad({ junction, exits }: LaneNode): boolean {
  const { turn, to } = exits[0]!;
  return junction === undefined && turn === 'straight' && to.junction === undefined;
}

function chooseTarget(
  { position, heading }: CarState,
  { nodes }: LaneNetwork,
  world: Surroundings['world'],
  random: Random,
): LaneNode {
  const forward = headingToVector(heading);
  const effort = (node: LaneNode): number => {
    const way = subtract(node.entry, position);
    const distance = Math.hypot(way.x, way.y);
    if (distance > RECOVERY.searchRadius || !isPlainRoad(node)) return Infinity;
    const toward = scale(way, 1 / Math.max(distance, 1));
    const turning = 2 - dot(toward, forward) - dot(toward, headingToVector(node.heading));
    const ideal = distance + turning * TILE_SIDE;
    const detour = isWayClear(position, node.entry, world) ? 0 : 1000;
    return ideal * (1 + random() * RECOVERY.indecision) + detour;
  };
  const efforts = nodes.map((node) => ({ node, effort: effort(node) }));
  const best = efforts.reduce((least, next) => (next.effort < least.effort ? next : least));
  return best.effort < Infinity ? best.node : nearestNode(nodes, position);
}

function nearestNode(nodes: readonly LaneNode[], position: Vec2): LaneNode {
  const distanceTo = ({ entry }: LaneNode) =>
    Math.hypot(entry.x - position.x, entry.y - position.y);
  return nodes.reduce((a, b) => (distanceTo(b) < distanceTo(a) ? b : a));
}

function isWayClear(from: Vec2, to: Vec2, world: Surroundings['world']): boolean {
  const way = subtract(to, from);
  const steps = Math.ceil(Math.hypot(way.x, way.y) / (TILE_SIDE / 2));
  for (let i = 1; i <= steps; i++) {
    const { col, row } = worldToTile(add(from, scale(way, i / steps)));
    if (world.isSolidTile(col, row)) return false;
  }
  return true;
}

function alongLane(position: Vec2, { entry, heading }: LaneNode): number {
  return dot(subtract(position, entry), headingToVector(heading));
}

/** Follows the lane again when the vehicle is on it and faces the right way. */
function joinLane(
  car: CarState,
  kind: TrafficKind,
  target: LaneNode,
  network: LaneNetwork,
): Driving | undefined {
  const node = network.nodeAt(worldToTile(car.position), target.direction);
  if (!node || !isPlainRoad(node) || car.speed < 0) return undefined;
  const driving = startDriving(node, alongLane(car.position, node));
  const onLane = poseOnRoute(driving, kind, car.speed);
  const offset = subtract(car.position, onLane.position);
  const heading = angleBetween(onLane.heading, car.heading);
  const isOnLane =
    Math.hypot(offset.x, offset.y) < RECOVERY.laneOffset && Math.abs(heading) < RECOVERY.laneAngle;
  return isOnLane ? { ...driving, drift: { offset, heading } } : undefined;
}

function steer({ id, car, kind, mode }: TrafficVehicle<Returning>, around: Surroundings): CarInput {
  const forward = headingToVector(car.heading);
  const ahead = mode.isReversing ? scale(forward, -1) : forward;
  const bumper = add(car.position, scale(ahead, kind.spec.length / 2));
  const others = around.obstacles.filter(({ vehicleId }) =>
    isImpatient(mode) ? vehicleId === undefined : vehicleId !== id,
  );
  const pointAt = (distance: number) => add(bumper, scale(ahead, distance));
  if (findBlockage(pointAt, RECOVERY.lookAhead, kind.spec.width, others)) return HOLD_BRAKES;

  const turn = turnToward(aimPoint(car.position, mode.target), car);
  // In reverse the nose swings the other way.
  const wantsLeft = mode.isReversing ? turn < 0 : turn > 0;
  const isSteering = Math.abs(turn) > RECOVERY.steeringDeadband;
  return {
    accelerate: !mode.isReversing,
    brakeOrReverse: mode.isReversing,
    handbrake: false,
    steerLeft: isSteering && wantsLeft,
    steerRight: isSteering && !wantsLeft,
  };
}

function aimPoint(position: Vec2, target: LaneNode): Vec2 {
  const along = Math.max(alongLane(position, target) + RECOVERY.aimAhead, 0);
  return add(target.entry, scale(headingToVector(target.heading), along));
}

/** Heading change that points the nose at `point`, positive to the left. */
function turnToward(point: Vec2, { position, heading }: CarState): number {
  const forward = headingToVector(heading);
  const way = subtract(point, position);
  return Math.atan2(dot(way, turnLeft(forward)), dot(way, forward));
}

function nextGear(
  { isReversing, gearSeconds, reverseSeconds }: Returning,
  car: CarState,
  dt: number,
  random: Random,
): Pick<Returning, 'isReversing' | 'gearSeconds' | 'reverseSeconds'> {
  const isStuck = gearSeconds > RECOVERY.stuckSeconds && groundSpeed(car) < RECOVERY.restSpeed;
  const isDoneReversing = isReversing && gearSeconds > reverseSeconds;
  return isStuck || isDoneReversing
    ? { isReversing: !isReversing, gearSeconds: 0, reverseSeconds: pickReverseSeconds(random) }
    : { isReversing, gearSeconds: gearSeconds + dt, reverseSeconds };
}

function pickReverseSeconds(random: Random): number {
  const { min, max } = RECOVERY.reverseSeconds;
  return min + random() * (max - min);
}

function angleBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}
