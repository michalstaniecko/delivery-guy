import { dot, subtract, turnLeft } from '../car/carBody';
import { groundSpeed } from '../car/carPhysics';
import type { CrashCar } from '../car/crash';
import { headingToVector, type Vec2 } from '../iso';

/** A car as other drivers see it. */
export interface Obstacle {
  /** Undefined for the player. */
  vehicleId: number | undefined;
  position: Vec2;
  forward: Vec2;
  left: Vec2;
  halfLength: number;
  halfWidth: number;
  /** No part of the car is further than this from its middle. */
  reach: number;
  speed: number;
}

export interface Blockage {
  obstacle: Obstacle;
  distance: number;
}

/** Closer together than the narrowest car is wide, so that none slips between two samples. */
const SAMPLE_STEP = 16;
/** Room that a driver keeps on each side. */
const SIDE_MARGIN = 6;

export function toObstacle({ car, spec }: CrashCar, vehicleId?: number): Obstacle {
  const forward = headingToVector(car.heading);
  return {
    vehicleId,
    position: car.position,
    forward,
    left: turnLeft(forward),
    halfLength: spec.length / 2,
    halfWidth: spec.width / 2,
    reach: Math.hypot(spec.length, spec.width) / 2,
    speed: groundSpeed(car),
  };
}

/** The first thing in the way of a car `width` wide whose bumper moves along `pointAt`. */
export function findBlockage(
  pointAt: (distance: number) => Vec2,
  reach: number,
  width: number,
  obstacles: readonly Obstacle[],
): Blockage | undefined {
  const start = pointAt(0);
  const clearance = width / 2 + SIDE_MARGIN;
  const nearby = obstacles.filter((obstacle) => {
    const offset = subtract(obstacle.position, start);
    return dot(offset, offset) < (reach + clearance + obstacle.reach) ** 2;
  });
  if (nearby.length === 0) return undefined;
  for (let distance = 0; distance <= reach; distance += SAMPLE_STEP) {
    const point = pointAt(distance);
    const obstacle = nearby.find((each) => distanceTo(each, point) < clearance);
    if (obstacle) return { obstacle, distance };
  }
  return undefined;
}

function distanceTo(obstacle: Obstacle, point: Vec2): number {
  const offset = subtract(point, obstacle.position);
  const beyondEnd = Math.abs(dot(offset, obstacle.forward)) - obstacle.halfLength;
  const beyondSide = Math.abs(dot(offset, obstacle.left)) - obstacle.halfWidth;
  return Math.hypot(Math.max(beyondEnd, 0), Math.max(beyondSide, 0));
}
