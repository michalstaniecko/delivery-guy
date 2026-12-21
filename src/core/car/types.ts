import type { Vec2 } from '../iso';

/** Snapshot of a car on the ground plane. Units: world pixels, radians, seconds. */
export interface CarState {
  position: Vec2;
  /** Travel direction, see `headingToFrame` in `core/iso`. */
  heading: number;
  /** Signed speed along the heading: positive forward, negative in reverse. */
  speed: number;
}

/** Driver controls for one simulation step (arrow keys). */
export interface CarInput {
  accelerate: boolean;
  brakeOrReverse: boolean;
  steerLeft: boolean;
  steerRight: boolean;
}

/** Anything the car can bump into. */
export interface CollisionWorld {
  isSolidAt(point: Vec2): boolean;
}
