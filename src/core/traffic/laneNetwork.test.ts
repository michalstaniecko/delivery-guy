import { describe, expect, it } from 'vitest';
import { add, scale, turnLeft } from '../car/carBody';
import { headingToVector, TILE_SIDE, worldToTile, type TileCoord } from '../iso';
import type { CityMap } from '../map/cityMap';
import { parseLevel } from '../map/level';
import { parseProps } from '../props/propCatalogue';
import { parseWorldElements } from '../world/elements';
import { mapFiles, readElementsFile, readPropsFile, readMapFile } from '../world/worldFiles';
import { buildLaneNetwork, type LaneNode } from './laneNetwork';
import { pathEnd } from './lanePath';

const { legend } = parseWorldElements(readElementsFile());
const catalogue = parseProps(readPropsFile());

/** Inside a paved square wider than any road, such as the one in front of a warehouse. */
function isInYard(map: CityMap, { col, row }: TileCoord): boolean {
  const offsets = [0, 1, 2];
  const isPavedSquare = (left: number, top: number) =>
    offsets.every((c) => offsets.every((r) => map.isRoad(left + c, top + r)));
  return offsets.some((c) => offsets.some((r) => isPavedSquare(col - c, row - r)));
}

describe.each(mapFiles())('lanes of %s', (file) => {
  const { map } = parseLevel(readMapFile(file), legend, catalogue);
  const network = buildLaneNetwork(map);

  it('cover every road tile outside yards', () => {
    const covered = new Set(network.nodes.map(({ col, row }) => `${col},${row}`));
    const roads = [...map.tilesBackToFront()].filter(({ col, row }) => map.isRoad(col, row));
    const uncovered = roads.filter(({ col, row }) => !covered.has(`${col},${row}`));
    expect(uncovered.filter((tile) => !isInYard(map, tile))).toEqual([]);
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
      expect(isRoadBeside(node, -1) && !isInYard(map, node)).toBe(false);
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
