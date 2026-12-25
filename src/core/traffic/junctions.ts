import type { Lane } from './laneNetwork';
import { pointOnPath } from './lanePath';

/** A way through one junction that a vehicle has to itself, or is waiting for. */
export interface Crossing {
  vehicleId: number;
  junction: number;
  lanes: readonly Lane[];
  /** Length of road that the vehicle will take up behind the junction. */
  roomNeeded: number;
}

export interface WaitingCrossing extends Crossing {
  waitedSeconds: number;
}

/** Lanes whose middles stay this far apart can be driven at the same time. */
const SAFE_DISTANCE = 62;
const SAMPLES = 8;

const samplesOf = new WeakMap<Lane, readonly { x: number; y: number }[]>();

/** Whether a vehicle may enter: nobody is crossing its way or has been waiting longer to do so. */
export function mayEnter(
  wanted: WaitingCrossing,
  taken: readonly Crossing[],
  waiting: readonly WaitingCrossing[],
): boolean {
  const isInTheWay = (other: Crossing) =>
    other.vehicleId !== wanted.vehicleId && crossingsConflict(other, wanted);
  return (
    !taken.some(isInTheWay) &&
    !waiting.some((other) => other.waitedSeconds > wanted.waitedSeconds && isInTheWay(other))
  );
}

/** Length of road behind the junction needed by those already on their way to the same exit. */
export function roomTakenAtExit(
  { vehicleId, lanes }: Crossing,
  taken: readonly Crossing[],
): number {
  const exit = lanes.at(-1)!.to;
  const sameExit = taken.filter(
    (other) => other.vehicleId !== vehicleId && other.lanes.at(-1)!.to === exit,
  );
  return sameExit.reduce((total, { roomNeeded }) => total + roomNeeded, 0);
}

function crossingsConflict(a: Crossing, b: Crossing): boolean {
  if (a.junction !== b.junction) return false;
  // Cars that come in one after another just keep their distance.
  if (a.lanes[0]!.from === b.lanes[0]!.from) return false;
  return a.lanes.some((laneA) => b.lanes.some((laneB) => lanesConflict(laneA, laneB)));
}

function lanesConflict(a: Lane, b: Lane): boolean {
  return lanePoints(a).some((p) =>
    lanePoints(b).some((q) => Math.hypot(p.x - q.x, p.y - q.y) < SAFE_DISTANCE),
  );
}

function lanePoints(lane: Lane): readonly { x: number; y: number }[] {
  const known = samplesOf.get(lane);
  if (known) return known;
  const points = Array.from({ length: SAMPLES + 1 }, (_, i) =>
    pointOnPath(lane.path, (lane.length * i) / SAMPLES),
  );
  samplesOf.set(lane, points);
  return points;
}
