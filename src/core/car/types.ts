import type { Vec2 } from '../iso';
import type { ConvexPolygon } from '../polygon';
import type { Damage } from './damage';

/** Snapshot of a car on the ground plane. Units: world pixels, radians, seconds. */
export interface CarState {
  position: Vec2;
  /** Direction the nose points, see `headingToVector` in `core/iso`. */
  heading: number;
  /** Signed speed along the heading: positive forward, negative in reverse. */
  speed: number;
  /** Signed speed across the heading, positive to the car's left; large while the car slides. */
  sideSpeed: number;
  /** Heading change per second, positive counter-clockwise. */
  spin: number;
  /** What collisions have done to the bodywork; it also changes how the car drives. */
  damage: Damage;
}

/** Driver controls for one simulation step (arrow keys and space). */
export interface CarInput {
  accelerate: boolean;
  brakeOrReverse: boolean;
  /** Locks the rear wheels, so that the tail slides out in a bend. */
  handbrake: boolean;
  steerLeft: boolean;
  steerRight: boolean;
}

/** The ground the car drives on and what it can bump into. */
export interface CollisionWorld {
  /** Whether the whole tile is solid. */
  isSolidTile(col: number, row: number): boolean;
  /** Solid areas smaller than a tile that may reach within `distance` of a point. */
  obstaclesNear?(point: Vec2, distance: number): readonly ConvexPolygon[];
  /** Fastest the ground lets a car go, in world pixels per second; undefined means no limit. */
  speedLimitAt?(point: Vec2): number | undefined;
}
