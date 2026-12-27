import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../car/simulation';
import { directionHeading } from '../traffic/laneNetwork';
import type { RoadLayout } from './conduct';
import { CLEAN_RECORD, ROAD_RULES, stepDrivingRecord, type DrivingRecord } from './drivingRecord';

const FRAME = 1 / 60;
const SPEED = 20 * SIMULATION.pixelsPerMetre;
const EAST = 0;
const layoutWith = (hasSidewalk: boolean): RoadLayout => ({
  map: { isSidewalk: () => hasSidewalk },
  network: {
    nodeAt: (_tile, direction) =>
      direction === EAST ? { heading: directionHeading(EAST), junction: undefined } : undefined,
  },
});
const ONE_WAY_ROAD = layoutWith(false);
const SIDEWALK = layoutWith(true);

const along = {
  position: { x: 0, y: 0 },
  heading: directionHeading(0),
  speed: SPEED,
  sideSpeed: 0,
};
const against = { ...along, heading: directionHeading(2) };

function drive(
  record: DrivingRecord,
  car: typeof along,
  seconds: number,
  { layout = ONE_WAY_ROAD, isCrashing = false } = {},
): DrivingRecord {
  let state = record;
  for (let frame = 0; frame < Math.round(seconds / FRAME); frame++) {
    state = stepDrivingRecord(state, car, isCrashing, layout, FRAME);
  }
  return state;
}

const LONG_ENOUGH = ROAD_RULES.secondsPerOffence + 0.1;

describe('stepDrivingRecord', () => {
  it('measures the distance driven along the lane', () => {
    const record = drive(CLEAN_RECORD, along, 5);
    expect(record.metresInLane).toBeCloseTo(100);
    expect(record.offences).toEqual(CLEAN_RECORD.offences);
  });

  it('counts driving against the traffic for as long as it lasts, and pays nothing for it', () => {
    const record = drive(CLEAN_RECORD, against, 2 * LONG_ENOUGH);
    expect(record.offences.wrongWay).toBe(2);
    expect(record.metresInLane).toBe(0);
  });

  it('allows a short time in the other lane, e.g. to overtake', () => {
    const overtaking = drive(CLEAN_RECORD, against, ROAD_RULES.secondsPerOffence * 0.8);
    expect(overtaking.ongoing?.offence).toBe('wrongWay');
    const back = drive(overtaking, along, 0.5);
    expect(drive(back, against, ROAD_RULES.secondsPerOffence * 0.8).offences.wrongWay).toBe(0);
  });

  it('does not let a short crossing wipe out the time spent in the wrong lane', () => {
    const across = { ...along, heading: directionHeading(1) };
    const beforeCrossing = drive(CLEAN_RECORD, against, ROAD_RULES.secondsPerOffence * 0.7);
    const afterCrossing = drive(beforeCrossing, across, 0.3);
    const further = drive(afterCrossing, against, ROAD_RULES.secondsPerOffence * 0.7);
    expect(further.offences.wrongWay).toBe(1);
    expect(drive(beforeCrossing, across, 3).ongoing).toBeUndefined();
  });

  it('counts driving along a sidewalk', () => {
    const record = drive(CLEAN_RECORD, along, LONG_ENOUGH, { layout: SIDEWALK });
    expect(record.offences).toEqual({ ...CLEAN_RECORD.offences, onSidewalk: 1 });
  });

  it('counts cars that rub against each other as one collision, and a later crash as another', () => {
    const crashed = drive(CLEAN_RECORD, along, 0.5, { isCrashing: true });
    expect(crashed.offences.collision).toBe(1);
    const touchedAgain = drive(drive(crashed, along, 0.5), along, FRAME, { isCrashing: true });
    expect(touchedAgain.offences.collision).toBe(1);
    const later = drive(touchedAgain, along, ROAD_RULES.secondsBetweenCollisions + 0.1);
    expect(drive(later, along, FRAME, { isCrashing: true }).offences.collision).toBe(2);
  });

  it('remembers the latest offence and how long ago it was', () => {
    const { latest } = drive(drive(CLEAN_RECORD, against, LONG_ENOUGH), along, 1);
    expect(latest?.offence).toBe('wrongWay');
    expect(latest?.secondsAgo).toBeCloseTo(1.1, 1);
  });
});
