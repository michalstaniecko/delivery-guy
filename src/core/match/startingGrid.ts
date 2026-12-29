import { createCar } from '../car/carPhysics';
import type { CarState } from '../car/types';
import { headingToVector, TILE_SIDE, tileCenterToWorld, worldToTile, type Vec2 } from '../iso';
import type { Level } from '../map/level';
import { DIRECTIONS, type LaneNetwork } from '../traffic/laneNetwork';
import { isPlainRoad } from '../traffic/recovery';

/** Between the middles of two cars, enough for the longest ones to stand in any direction. */
const ROOM_ON_LANE = TILE_SIDE * 1.6;
/** Less than a tile, as cars in a yard are parked side by side, one on each tile. */
const ROOM_IN_YARD = TILE_SIDE * 0.95;

interface ParkingSpot {
  position: Vec2;
  heading: number;
  /** How far any other car has to be. */
  room: number;
}

const distanceBetween = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * A parked car at the start of the map. When that is taken, it stands beside it if the start is
 * in a yard, or else on the nearest free lane.
 */
export function parkAtStart(
  { map, spawn }: Pick<Level, 'map' | 'spawn'>,
  network: Pick<LaneNetwork, 'nodes' | 'nodeAt'>,
  others: readonly CarState[],
): CarState {
  const { heading } = spawn;
  const start = { position: tileCenterToWorld(spawn.tile), heading, room: ROOM_ON_LANE };
  const lanes = network.nodes
    .filter(isPlainRoad)
    .map((node) => ({
      position: tileCenterToWorld(node),
      heading: node.heading,
      room: ROOM_ON_LANE,
    }))
    .sort(
      (a, b) =>
        distanceBetween(a.position, start.position) - distanceBetween(b.position, start.position),
    );
  const isFree = ({ position, room }: ParkingSpot) =>
    others.every((other) => distanceBetween(other.position, position) > room);
  const spots = [...yardSpots({ map, spawn }, network), start, ...lanes];
  const spot = spots.find(isFree) ?? start;
  return createCar(spot.position, spot.heading);
}

/** The start and the tiles to its right and left, as far as they are paved but have no lane. */
function yardSpots(
  { map, spawn: { tile, heading } }: Pick<Level, 'map' | 'spawn'>,
  { nodeAt }: Pick<LaneNetwork, 'nodeAt'>,
): ParkingSpot[] {
  const start = tileCenterToWorld(tile);
  const right = headingToVector(heading - Math.PI / 2);
  return [0, 1, -1]
    .map((tilesToTheRight) => ({
      x: start.x + right.x * TILE_SIDE * tilesToTheRight,
      y: start.y + right.y * TILE_SIDE * tilesToTheRight,
    }))
    .filter((position) => {
      const { col, row } = worldToTile(position);
      const hasLane = DIRECTIONS.some((direction) => nodeAt({ col, row }, direction));
      return map.isRoad(col, row) && map.isClearTile(col, row) && !hasLane;
    })
    .map((position) => ({ position, heading, room: ROOM_IN_YARD }));
}
