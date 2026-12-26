import { describe, expect, it } from 'vitest';
import { tileCenterToWorld } from '../iso';
import { parseLevel } from '../map/level';
import { buildLaneNetwork, directionHeading, type Direction } from '../traffic/laneNetwork';
import { parseProps } from '../props/propCatalogue';
import { parseWorldElements } from '../world/elements';
import { readElementsFile, readPropsFile } from '../world/worldFiles';
import { judgeConduct, type RoadLayout } from './conduct';

const [EAST, SOUTH, WEST, NORTH] = [0, 1, 2, 3] as const;
const { legend } = parseWorldElements(readElementsFile());
const catalogue = parseProps(readPropsFile());
const LAYOUT = [
  '.:::##::::..',
  '.:::##::::..',
  '.:::##::::..',
  '############',
  '############',
  '.:::##::::..',
  '.:::##::::..',
  '.:::##::::..',
];
const { map } = parseLevel(
  { spawn: { col: 1, row: 3, direction: '+col' }, layout: LAYOUT },
  legend,
  catalogue,
);
const crossroads: RoadLayout = { map, network: buildLaneNetwork(map) };

const driving = (col: number, row: number, direction: Direction, speed = 300) => ({
  position: tileCenterToWorld({ col, row }),
  heading: directionHeading(direction),
  speed,
  sideSpeed: 0,
});

describe('judgeConduct', () => {
  it.each([
    ['right lane eastbound', 2, 4, EAST, 'inLane'],
    ['left lane eastbound', 2, 3, EAST, 'wrongWay'],
    ['right lane westbound', 2, 3, WEST, 'inLane'],
    ['left lane westbound', 2, 4, WEST, 'wrongWay'],
    ['right lane northbound', 5, 1, NORTH, 'inLane'],
    ['left lane northbound', 4, 1, NORTH, 'wrongWay'],
    ['straight across a road', 2, 4, SOUTH, 'free'],
    ['the wrong way inside the crossing', 5, 3, EAST, 'free'],
    ['the sidewalk', 2, 2, EAST, 'onSidewalk'],
    ['the grass', 0, 1, EAST, 'free'],
  ] as const)('%s', (_name, col, row, direction, expected) => {
    expect(judgeConduct(driving(col, row, direction), crossroads)).toBe(expected);
  });

  it('does not judge a car that stands or backs up', () => {
    expect(judgeConduct(driving(2, 3, EAST, 0), crossroads)).toBe('free');
    expect(judgeConduct(driving(2, 3, WEST, -150), crossroads)).toBe('free');
    expect(judgeConduct(driving(2, 2, EAST, -150), crossroads)).toBe('free');
  });

  it('goes by where a sliding car moves, not by where its nose points', () => {
    const noseAcrossTheRoad = directionHeading(EAST) - Math.PI / 2;
    const sliding = { ...driving(2, 4, EAST, 60), heading: noseAcrossTheRoad, sideSpeed: 300 };
    expect(judgeConduct(sliding, crossroads)).toBe('inLane');
  });

  it('allows every lane of a one-way road in its direction only', () => {
    const oneWay: RoadLayout = {
      map,
      network: {
        nodeAt: (_tile, direction) =>
          direction === EAST ? { heading: directionHeading(EAST), junction: undefined } : undefined,
      },
    };
    for (const lane of [3, 4]) {
      expect(judgeConduct(driving(2, lane, EAST), oneWay)).toBe('inLane');
      expect(judgeConduct(driving(2, lane, WEST), oneWay)).toBe('wrongWay');
    }
  });
});
