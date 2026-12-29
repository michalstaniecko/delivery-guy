import { describe, expect, it } from 'vitest';
import { PICKUP } from '../car/carSpec';
import { headingToVector, TILE_SIDE, tileCenterToWorld, worldToTile, type TileCoord } from '../iso';
import { buildLaneNetwork, DIRECTIONS } from '../traffic/laneNetwork';
import type { CityMap } from './cityMap';
import { parseLevel } from './level';
import { CAMPAIGN, citiesOf } from '../campaign/campaign';
import { parseProps } from '../props/propCatalogue';
import { parseWorldElements } from '../world/elements';
import {
  mapFiles,
  readElementsFile,
  readPropsFile,
  readMapCatalogue,
  readMapFile,
} from '../world/worldFiles';

const { legend } = parseWorldElements(readElementsFile());
const catalogue = parseProps(readPropsFile());

function roadTilesReachableFrom(start: TileCoord, cityMap: CityMap): Set<string> {
  const key = ({ col, row }: TileCoord) => `${col},${row}`;
  const seen = new Set([key(start)]);
  const queue = [start];
  for (let tile = queue.pop(); tile; tile = queue.pop()) {
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const next = { col: tile.col + dc, row: tile.row + dr };
      if (cityMap.isRoad(next.col, next.row) && !seen.has(key(next))) {
        seen.add(key(next));
        queue.push(next);
      }
    }
  }
  return seen;
}

describe.each(mapFiles())('%s', (file) => {
  const { map, spawn } = parseLevel(readMapFile(file), legend, catalogue);

  it('spawns the car on a road, facing along the road', () => {
    const { col, row } = spawn.tile;
    expect(map.isRoad(col, row)).toBe(true);
    const ahead = worldToTile({
      x: tileCenterToWorld(spawn.tile).x + headingToVector(spawn.heading).x * 128,
      y: tileCenterToWorld(spawn.tile).y + headingToVector(spawn.heading).y * 128,
    });
    expect(map.isRoad(ahead.col, ahead.row)).toBe(true);
  });

  it('leaves room for the whole car around the spawn point', () => {
    const centre = tileCenterToWorld(spawn.tile);
    const forward = headingToVector(spawn.heading);
    const side = { x: forward.y, y: -forward.x };
    const halfLength = PICKUP.length / 2 + 8;
    const halfWidth = PICKUP.width / 2 + 8;
    for (const along of [-halfLength, 0, halfLength]) {
      for (const across of [-halfWidth, 0, halfWidth]) {
        const point = {
          x: centre.x + forward.x * along + side.x * across,
          y: centre.y + forward.y * along + side.y * across,
        };
        expect(map.isSolidAt(point)).toBe(false);
      }
    }
  });

  it('connects every road tile to the spawn', () => {
    const reachable = roadTilesReachableFrom(spawn.tile, map);
    const roads = [...map.tilesBackToFront()].filter(({ cell }) => cell.ground.group === 'roads');
    const unreachable = roads.filter(({ col, row }) => !reachable.has(`${col},${row}`));
    expect(unreachable).toEqual([]);
    expect(roads.length).toBeGreaterThan(0);
  });

  it('walls the map in with non-road tiles so roads never run off the edge', () => {
    const edgeRoads = [...map.tilesBackToFront()].filter(
      ({ col, row }) =>
        map.isRoad(col, row) &&
        (col === 0 || row === 0 || col === map.cols - 1 || row === map.rows - 1),
    );
    expect(edgeRoads).toEqual([]);
  });
});

const playedMaps = new Set([
  ...readMapCatalogue().map(({ id }) => id),
  ...citiesOf(CAMPAIGN).map(({ map }) => map),
]);

describe.each([...playedMaps])('the depot of %s', (id) => {
  const { map, delivery, spawn } = parseLevel(readMapFile(`${id}.json`), legend, catalogue);
  const { col, row, cols, rows } = delivery!.places.depot;
  const tiles = Array.from({ length: cols * rows }, (_, i) => ({
    col: col + (i % cols),
    row: row + Math.floor(i / cols),
  }));

  it('is a paved yard that no traffic passes through', () => {
    const { nodeAt } = buildLaneNetwork(map);
    for (const tile of tiles) {
      expect(map.isRoad(tile.col, tile.row)).toBe(true);
      expect(DIRECTIONS.filter((direction) => nodeAt(tile, direction))).toEqual([]);
    }
  });

  it('is where a shift starts, with a straight way out to the street', () => {
    expect(tiles).toContainEqual(spawn.tile);
    const { nodeAt } = buildLaneNetwork(map);
    const forward = headingToVector(spawn.heading);
    const start = tileCenterToWorld(spawn.tile);
    const wayOut = [1, 2, 3, 4].map((count) =>
      worldToTile({
        x: start.x + forward.x * TILE_SIDE * count,
        y: start.y + forward.y * TILE_SIDE * count,
      }),
    );
    expect(wayOut.map((tile) => map.isRoad(tile.col, tile.row))).toEqual([true, true, true, true]);
    expect(DIRECTIONS.some((direction) => nodeAt(wayOut[3]!, direction))).toBe(true);
  });

  it('lies in front of the warehouse', () => {
    const nextToYard = Array.from({ length: rows }, (_, i) => map.cellAt(col - 2, row + i));
    expect(nextToYard.map((cell) => cell?.object?.id)).toEqual(['warehouse-2-2', 'warehouse-3-2']);
  });
});

describe('maps.json', () => {
  it('offers maps that exist and have something to deliver', () => {
    for (const { id } of readMapCatalogue()) {
      expect(mapFiles()).toContain(`${id}.json`);
      expect(parseLevel(readMapFile(`${id}.json`), legend, catalogue).delivery).toBeDefined();
    }
  });
});
