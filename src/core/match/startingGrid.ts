import { createCar } from '../car/carPhysics';
import type { CarState } from '../car/types';
import { TILE_SIDE, tileCenterToWorld, type Vec2 } from '../iso';
import type { Level } from '../map/level';
import type { LaneNetwork } from '../traffic/laneNetwork';
import { isPlainRoad } from '../traffic/recovery';

/** Between the middles of two cars, enough for the longest ones to stand in any direction. */
const ROOM_FOR_CAR = TILE_SIDE * 1.6;

const distanceBetween = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** A parked car at the start of the map or, when that is taken, on the nearest free lane. */
export function parkAtStart(
  { spawn }: Pick<Level, 'spawn'>,
  { nodes }: Pick<LaneNetwork, 'nodes'>,
  others: readonly CarState[],
): CarState {
  const start = { position: tileCenterToWorld(spawn.tile), heading: spawn.heading };
  const lanes = nodes
    .filter(isPlainRoad)
    .map((node) => ({ position: tileCenterToWorld(node), heading: node.heading }))
    .sort(
      (a, b) =>
        distanceBetween(a.position, start.position) - distanceBetween(b.position, start.position),
    );
  const isFree = ({ position }: { position: Vec2 }) =>
    others.every((other) => distanceBetween(other.position, position) > ROOM_FOR_CAR);
  const { position, heading } = [start, ...lanes].find(isFree) ?? start;
  return createCar(position, heading);
}
