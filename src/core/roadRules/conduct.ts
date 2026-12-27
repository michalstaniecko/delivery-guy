import type { CarState } from '../car/types';
import { worldToTile } from '../iso';
import type { CityMap } from '../map/cityMap';
import { DIRECTIONS, type LaneNetwork } from '../traffic/laneNetwork';

/** How the car is being driven right now; `free` neither earns nor costs anything. */
export type Conduct = 'inLane' | 'wrongWay' | 'onSidewalk' | 'free';

export type Motion = Pick<CarState, 'position' | 'heading' | 'speed' | 'sideSpeed'>;

export interface RoadLayout {
  map: Pick<CityMap, 'isSidewalk'>;
  /** Decides which ways each tile may be driven, so it needs no two-way, two-lane roads. */
  network: { nodeAt(...args: Parameters<LaneNetwork['nodeAt']>): LaneDirection | undefined };
}

type LaneDirection = Pick<NonNullable<ReturnType<LaneNetwork['nodeAt']>>, 'heading' | 'junction'>;

/** World pixels per second; slower cars, and those in reverse, are parking or getting unstuck. */
const MIN_JUDGED_SPEED = 40;
/** Cosine of the widest angle to a lane, 60 degrees, that still counts as driving along it. */
const ALONG_LANE = 0.5;

export function judgeConduct(car: Motion, { map, network }: RoadLayout): Conduct {
  if (car.speed < MIN_JUDGED_SPEED) return 'free';
  const tile = worldToTile(car.position);
  if (map.isSidewalk(tile.col, tile.row)) return 'onSidewalk';

  const lanes = DIRECTIONS.map((direction) => network.nodeAt(tile, direction)).filter(
    (lane) => lane !== undefined,
  );
  if (lanes.length === 0) return 'free';
  const alignment = Math.max(...lanes.map(({ heading }) => Math.cos(travelHeading(car) - heading)));
  if (alignment >= ALONG_LANE) return 'inLane';
  // Turning left leads across the lanes of others, so a junction has no wrong way.
  const isInJunction = lanes.some(({ junction }) => junction !== undefined);
  return !isInJunction && alignment <= -ALONG_LANE ? 'wrongWay' : 'free';
}

/** Where the car moves, which in a slide is not where its nose points. */
function travelHeading({ heading, speed, sideSpeed }: Omit<Motion, 'position'>): number {
  return heading + Math.atan2(sideSpeed, speed);
}
