import type { TileCoord } from '../iso';
import { parseCityMap, type MapLegend } from './cityMap';

export const LEVEL_LEGEND: MapLegend = {
  '.': { kind: 'grass' },
  '#': { kind: 'road' },
  ':': { kind: 'sidewalk' },
  T: { kind: 'tree' },
  '~': { kind: 'water' },
  '1': { kind: 'building', floors: 1 },
  '2': { kind: 'building', floors: 2 },
  '3': { kind: 'building', floors: 3 },
  '4': { kind: 'building', floors: 4 },
};

/**
 * Four town blocks inside a ring road, split by a crossroads: two blocks of
 * buildings round a green courtyard at the back, a park with a pond and a
 * low-rise neighbourhood at the front. Row 0 is the top edge of the screen.
 */
const LEVEL1_LAYOUT = [
  '.T...T..T....T..T...T....T..T.',
  '.::::::::::::::::::::::::::::.',
  '.:##########################:T',
  '.:##########################:.',
  'T:##::::::::::##::::::::::##:.',
  '.:##:34433443:##:44332211:##:.',
  '.:##:4..TT..3:##:43T..T12:##:.',
  '.:##:3.T..T.3:##:33....22:##:T',
  '.:##:4......2:##:2..TT..3:##:.',
  'T:##:3..T...3:##:2..TT..3:##:.',
  '.:##:4.T..T.2:##:22....33:##:.',
  '.:##:3......3:##:21T..T34:##:.',
  '.:##:22322332:##:11223322:##:T',
  'T:##::::::::::##::::::::::##:.',
  '.:##########################:.',
  '.:##########################:.',
  '.:##::::::::::##::::::::::##:.',
  '.:##:T..T..T.:##:22112211:##:T',
  '.:##:..~~~..T:##:2.T..T.1:##:.',
  'T:##:.~~~~~..:##:1......2:##:.',
  '.:##:T~~~~~.T:##:2.T22T.1:##:.',
  '.:##:..~~~~..:##:1..22..2:##:T',
  '.:##:T..~~..T:##:2.T..T.1:##:.',
  'T:##:.T....T.:##:1......2:##:.',
  '.:##:T..TT..T:##:11T11T11:##:.',
  '.:##::::::::::##::::::::::##:T',
  '.:##########################:.',
  'T:##########################:.',
  '.::::::::::::::::::::::::::::.',
  '.T..T....T...T..T....T..T...T.',
];

/** Heading of a car driving towards increasing col (screen bottom-right), see `core/iso`. */
const HEADING_ALONG_COLS = -Math.PI / 4;

export interface Level {
  layout: readonly string[];
  spawn: { tile: TileCoord; heading: number };
}

export const LEVEL1: Level = {
  layout: LEVEL1_LAYOUT,
  // Right-hand lane of the central avenue, driving towards the crossroads.
  spawn: { tile: { col: 6, row: 15 }, heading: HEADING_ALONG_COLS },
};

export function loadLevel(level: Level = LEVEL1) {
  return { map: parseCityMap(level.layout, LEVEL_LEGEND), spawn: level.spawn };
}
