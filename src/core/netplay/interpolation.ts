import type { CarPose } from '../car/carBody';
import type { Vec2 } from '../iso';

/** Further than any car drives between two updates, so it was put somewhere else. */
export const MAX_MOVE = 200;

export function interpolatePose(from: CarPose, to: CarPose, progress: number): CarPose {
  if (distanceBetween(from.position, to.position) > MAX_MOVE) return to;
  return {
    position: {
      x: from.position.x + (to.position.x - from.position.x) * progress,
      y: from.position.y + (to.position.y - from.position.y) * progress,
    },
    heading: from.heading + shortestTurn(from.heading, to.heading) * progress,
  };
}

/** From one heading to another, the shorter way round; between −π and π. */
export function shortestTurn(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export function distanceBetween(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
