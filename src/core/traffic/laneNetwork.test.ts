import { describe, expect, it } from 'vitest';
import { add, scale, turnLeft } from '../car/carBody';
import { headingToVector, TILE_SIDE, worldToTile } from '../iso';
import { parseLevel } from '../map/level';
import { parseProps } from '../props/propCatalogue';
import { parseWorldElements } from '../world/elements';
import { mapFiles, readElementsFile, readPropsFile, readMapFile } from '../world/worldFiles';
import { buildLaneNetwork, type LaneNode } from './laneNetwork';
import { pathEnd } from './lanePath';

const { legend } = parseWorldElements(readElementsFile());
const catalogue = parseProps(readPropsFile());

describe.each(mapFiles())('lanes of %s', (file) => {
  const { map } = parseLevel(readMapFile(file), legend, catalogue);
  const network = buildLaneNetwork(map);

  it('cover every road tile', () => {
    const covered = new Set(network.nodes.map(({ col, row }) => `${col},${row}`));
    expect(covered.size).toBe(network.roadTileCount);
  });

  it('keep to the right half of the road', () => {
    const isRoadBeside = (node: LaneNode, tilesToTheLeft: number) => {
      const left = turnLeft(headingToVector(node.heading));
      const middle = add(node.entry, scale(headingToVector(node.heading), TILE_SIDE / 2));
      const { col, row } = worldToTile(add(middle, scale(left, TILE_SIDE * tilesToTheLeft)));
      return map.isRoad(col, row);
    };
    const plain = network.nodes.filter(({ junction }) => junction === undefined);
    expect(plain.length).toBeGreaterThan(0);
    for (const node of plain) {
      expect(isRoadBeside(node, 1)).toBe(true);
      expect(isRoadBeside(node, -1)).toBe(false);
    }
  });

  it('join up without gaps or kinks and never end', () => {
    for (const { exits } of network.nodes) {
      expect(exits.length).toBeGreaterThan(0);
      for (const { path, to } of exits) {
        const { from, heading } = pathEnd(path);
        expect(Math.hypot(from.x - to.entry.x, from.y - to.entry.y)).toBeCloseTo(0);
        expect(Math.cos(heading - to.heading)).toBeCloseTo(1);
        expect(network.nodes).toContain(to);
      }
    }
  });
});
