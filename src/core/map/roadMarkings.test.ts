import { describe, expect, it } from 'vitest';
import { worldToTileFloat } from '../iso';
import { parseCityMap } from './cityMap';
import { pedestrianCrossings, roadCentreLines } from './roadMarkings';

const legend = {
  '#': { ground: { id: 'road', group: 'roads', solid: false } },
  '.': { ground: { id: 'grass', group: 'grass', solid: false } },
};
const straight = parseCityMap(['.....', '#####', '#####', '.....'], legend);
const junction = parseCityMap(
  ['....##....', '....##....', '....##....', '##########', '##########', '..........'],
  legend,
);

describe('roadCentreLines', () => {
  it('run down the middle of a straight road', () => {
    const lines = roadCentreLines(straight);
    expect(lines).toHaveLength(5);
    expect(lines.map(({ from }) => worldToTileFloat(from).row)).toEqual(Array(5).fill(1.5));
  });

  it('leave out junctions and the crossings before them', () => {
    const cols = roadCentreLines(junction)
      .map(({ from, to }) => [worldToTileFloat(from), worldToTileFloat(to)] as const)
      .filter(([from, to]) => from.row === to.row)
      .map(([from, to]) => (from.col + to.col) / 2);
    expect(cols).toEqual([0, 1, 2, 7, 8, 9]);
  });
});

describe('pedestrianCrossings', () => {
  it('are painted only where a road meets a junction', () => {
    const bend = parseCityMap(['....##', '....##', '######', '######'], legend);
    expect(pedestrianCrossings(straight)).toEqual([]);
    expect(pedestrianCrossings(bend)).toEqual([]);
  });

  it('lie on the last road tiles before the junction, on every side of it', () => {
    const tiles = pedestrianCrossings(junction)
      .flat()
      .map(worldToTileFloat)
      .map(({ col, row }) => `${Math.round(col)},${Math.round(row)}`);
    expect([...new Set(tiles)].sort()).toEqual(['3,3', '3,4', '4,2', '5,2', '6,3', '6,4']);
  });
});
