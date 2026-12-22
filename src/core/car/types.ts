import type { Vec2 } from '../iso';

/** Snapshot of a car on the ground plane. Units: world pixels, radians, seconds. */
export interface CarState {
  position: Vec2;
  /** Direction the nose points, see `headingToFrame` in `core/iso`. */
  heading: number;
  /** Signed speed along the heading: positive forward, negative in reverse. */
  speed: number;
  /** Signed speed across the heading, positive to the car's left; large while the car slides. */
  sideSpeed: number;
  /** Heading change per second, positive counter-clockwise. */
  spin: number;
}

/** Driver controls for one simulation step (arrow keys). */
export interface CarInput {
  accelerate: boolean;
  brakeOrReverse: boolean;
  steerLeft: boolean;
  steerRight: boolean;
}

/** The ground the car drives on and the tiles it can bump into. */
export interface CollisionWorld {
  isSolidTile(col: number, row: number): boolean;
  /** Fastest the ground lets a car go, in world pixels per second; undefined means no limit. */
  speedLimitAt?(point: Vec2): number | undefined;
}
