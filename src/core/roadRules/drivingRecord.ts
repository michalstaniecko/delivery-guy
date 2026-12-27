import { groundSpeed } from '../car/carPhysics';
import { SIMULATION } from '../car/simulation';
import { judgeConduct, type Conduct, type Motion, type RoadLayout } from './conduct';

export const OFFENCES = ['wrongWay', 'onSidewalk', 'collision'] as const;
export type Offence = (typeof OFFENCES)[number];
type LastingOffence = Extract<Conduct, Offence>;

export const ROAD_RULES = {
  /** An offence counts each time it has lasted this long, which leaves time to overtake. */
  secondsPerOffence: 2,
  /** Cars that keep rubbing against each other crashed only once. */
  secondsBetweenCollisions: 1,
} as const;

/** Spares a driver who only cuts a corner the warning. */
const WARNING_AFTER_SECONDS = 0.5;

/** An offence that goes on and will soon count, once it is time to warn the player. */
export function imminentOffence({ ongoing }: DrivingRecord): Offence | undefined {
  return ongoing && ongoing.seconds >= WARNING_AFTER_SECONDS ? ongoing.offence : undefined;
}

/** How well the player has kept to the rules of the road during one shift. */
export interface DrivingRecord {
  /** Distance driven on the road in the direction of its lane. */
  metresInLane: number;
  offences: Readonly<Record<Offence, number>>;
  /** Time gathered toward the next offence; it fades while the conduct is `free`. */
  ongoing?: { offence: LastingOffence; seconds: number } | undefined;
  latest?: { offence: Offence; secondsAgo: number } | undefined;
  /** Until another crash counts as a new one. */
  collisionCooldown: number;
}

export const CLEAN_RECORD: DrivingRecord = {
  metresInLane: 0,
  offences: { wrongWay: 0, onSidewalk: 0, collision: 0 },
  collisionCooldown: 0,
};

export function stepDrivingRecord(
  record: DrivingRecord,
  car: Motion,
  hasCausedCrash: boolean,
  layout: RoadLayout,
  dt: number,
): DrivingRecord {
  const { latest } = record;
  const aged = {
    ...record,
    latest: latest && { ...latest, secondsAgo: latest.secondsAgo + dt },
  };
  const conduct = judgeConduct(car, layout);
  return recordCollision(recordConduct(aged, conduct, groundSpeed(car), dt), hasCausedCrash, dt);
}

function recordConduct(
  record: DrivingRecord,
  conduct: Conduct,
  speed: number,
  dt: number,
): DrivingRecord {
  if (conduct === 'inLane') {
    const metres = (speed * dt) / SIMULATION.pixelsPerMetre;
    return { ...record, ongoing: undefined, metresInLane: record.metresInLane + metres };
  }
  if (conduct === 'free') return { ...record, ongoing: fade(record.ongoing, dt) };

  const before = record.ongoing?.offence === conduct ? record.ongoing.seconds : 0;
  const seconds = before + dt;
  if (seconds < ROAD_RULES.secondsPerOffence) {
    return { ...record, ongoing: { offence: conduct, seconds } };
  }
  const secondsOver = seconds - ROAD_RULES.secondsPerOffence;
  return commit({ ...record, ongoing: { offence: conduct, seconds: secondsOver } }, conduct);
}

/** Not dropped at once, or crossing a junction would wipe out the time spent in the wrong lane. */
function fade(ongoing: DrivingRecord['ongoing'], dt: number): DrivingRecord['ongoing'] {
  if (!ongoing || ongoing.seconds <= dt) return undefined;
  return { ...ongoing, seconds: ongoing.seconds - dt };
}

function recordCollision(record: DrivingRecord, hasCausedCrash: boolean, dt: number) {
  if (!hasCausedCrash) {
    return { ...record, collisionCooldown: Math.max(0, record.collisionCooldown - dt) };
  }
  const isNew = record.collisionCooldown === 0;
  return {
    ...(isNew ? commit(record, 'collision') : record),
    collisionCooldown: ROAD_RULES.secondsBetweenCollisions,
  };
}

function commit(record: DrivingRecord, offence: Offence): DrivingRecord {
  const offences = { ...record.offences, [offence]: record.offences[offence] + 1 };
  return { ...record, offences, latest: { offence, secondsAgo: 0 } };
}
