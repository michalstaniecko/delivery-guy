import type { CarState, CollisionWorld } from '../car/types';
import type { Vec2 } from '../iso';
import type { Crossing, WaitingCrossing } from './junctions';
import type { LaneNetwork, LaneNode } from './laneNetwork';
import type { Obstacle } from './obstacles';
import type { Random } from './random';
import type { Route } from './route';
import type { TrafficKind } from './trafficKinds';

/** Follows its lane. */
export interface Driving {
  type: 'driving';
  route: Route;
  /** Of the vehicle's middle along the route. */
  distance: number;
  /** How far off the lane the vehicle still is after it came back to it; soon fades to nothing. */
  drift: { offset: Vec2; heading: number };
  crossing?: Crossing | undefined;
  waiting?: WaitingCrossing | undefined;
  /** How long something other than the usual traffic has been in the way. */
  blockedSeconds: number;
}

/** Thrown about by a crash; the driver holds the brakes until the vehicle rests. */
export interface Knocked {
  type: 'knocked';
  restedSeconds: number;
}

/** Drives across open ground back to a lane. */
export interface Returning {
  type: 'returning';
  target: LaneNode;
  isReversing: boolean;
  /** Since the last change between forward and reverse. */
  gearSeconds: number;
  /** How long to back up; varies, so that two vehicles do not keep getting in each other's way. */
  reverseSeconds: number;
  elapsedSeconds: number;
}

export type TrafficMode = Driving | Knocked | Returning;

export interface TrafficVehicle<Mode extends TrafficMode = TrafficMode> {
  id: number;
  kind: TrafficKind;
  car: CarState;
  mode: Mode;
}

/** What a driver knows about the surroundings. */
export interface Surroundings {
  network: LaneNetwork;
  world: CollisionWorld;
  /** Every car, this vehicle's own included. */
  obstacles: readonly Obstacle[];
  /** Vehicles thrown off their way, which will not move on by themselves at once. */
  strayIds: ReadonlySet<number>;
  crossings: readonly Crossing[];
  waiting: readonly WaitingCrossing[];
  random: Random;
}
