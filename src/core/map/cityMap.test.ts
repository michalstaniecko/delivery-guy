import { describe, expect, it } from 'vitest';
import { speedToKmh } from '../car/carPhysics';
import { tileCenterToWorld, TILE_WIDTH } from '../iso';
import type { MapLegend } from '../world/elements';
import { CityMap, mapScreenBounds, parseCityMap } from './cityMap';
import { roadCentreLines } from './roadMarkings';

const grass = { id: 'grass', group: 'grass', images: ['grass'], solid: false };
const road = { id: 'road', group: 'roads', images: ['road'], solid: false };
const water = { id: 'water', group: 'water', images: ['water'], solid: true };
const tree = {
  id: 'tree',
  group: 'trees',
  images: ['tree'],
  solid: true,
  anchor: { x: 0, y: 0 },
  outline: [],
};
const flowers = { ...tree, id: 'flowers', solid: false };

const legend: MapLegend = {
  '.': { ground: grass },
  '#': { ground: road },
  '~': { ground: water },
  T: { ground: grass, object: tree },
  f: { ground: grass, object: flowers },
};

const HALF_TILE_DIAGONAL = TILE_WIDTH / 2;

describe('parseCityMap', () => {
  const map = parseCityMap(['.#~', 'T#.'], legend);

  it('reads characters as columns and lines as rows', () => {
    expect(map.cols).toBe(3);
    expect(map.rows).toBe(2);
    expect(map.isRoad(1, 0)).toBe(true);
    expect(map.isRoad(0, 1)).toBe(false);
    expect(map.cellAt(2, 0)).toEqual({ ground: water });
    expect(map.cellAt(0, 1)).toEqual({ ground: grass, object: tree });
    expect(map.cellAt(-1, 0)).toBeUndefined();
  });

  it('rejects unknown symbols and ragged rows', () => {
    expect(() => parseCityMap(['.x'], legend)).toThrow(/'x' at col 1, row 0/);
    expect(() => parseCityMap(['..', '.'], legend)).toThrow(/rectangular/);
    expect(() => new CityMap([])).toThrow();
  });
});

describe('solidity', () => {
  const map = parseCityMap(['..f', '.T.', '.#~'], legend);

  it('treats solid ground, solid objects and everything off the map as solid', () => {
    expect(map.isSolidTile(1, 1)).toBe(true);
    expect(map.isSolidTile(2, 2)).toBe(true);
    expect(map.isSolidTile(1, 2)).toBe(false);
    expect(map.isSolidTile(0, 0)).toBe(false);
    expect(map.isSolidTile(2, 0)).toBe(false);
    expect(map.isSolidTile(-1, 0)).toBe(true);
    expect(map.isSolidTile(3, 0)).toBe(true);
    expect(map.isSolidTile(0, 3)).toBe(true);
  });

  it('answers isSolidAt for world points by the tile under them', () => {
    const treeTile = tileCenterToWorld({ col: 1, row: 1 });
    const road = tileCenterToWorld({ col: 1, row: 2 });
    expect(map.isSolidAt(treeTile)).toBe(true);
    expect(map.isSolidAt(road)).toBe(false);
  });

  it('switches exactly at the shared edge of two tiles', () => {
    // Road (1,2) lies one row below the tree (1,1): moving by −row is world (+64, −64).
    const road = tileCenterToWorld({ col: 1, row: 2 });
    const towardTree = { x: Math.SQRT1_2, y: -Math.SQRT1_2 };
    const pointAt = (distance: number) => ({
      x: road.x + towardTree.x * distance,
      y: road.y + towardTree.y * distance,
    });
    const edgeDistance = HALF_TILE_DIAGONAL * Math.SQRT2 * 0.5;
    expect(map.isSolidAt(pointAt(edgeDistance - 1))).toBe(false);
    expect(map.isSolidAt(pointAt(edgeDistance + 1))).toBe(true);
  });

  it('is solid beyond the outer edge of the map', () => {
    const corner = tileCenterToWorld({ col: 0, row: 0 });
    expect(map.isSolidAt(corner)).toBe(false);
    expect(map.isSolidAt({ x: corner.x, y: corner.y - HALF_TILE_DIAGONAL - 1 })).toBe(true);
  });
});

describe('tilesBackToFront', () => {
  it('visits every tile once, never before a tile drawn in front of it', () => {
    const map = parseCityMap(['...', '...'], legend);
    const order = [...map.tilesBackToFront()];
    expect(order).toHaveLength(6);
    const sums = order.map(({ col, row }) => col + row);
    expect(sums).toEqual([...sums].sort((a, b) => a - b));
  });
});

describe('mapScreenBounds', () => {
  it('encloses the outermost tile vertices', () => {
    // Left vertex of tile (0, rows-1), right vertex of (cols-1, 0).
    expect(mapScreenBounds({ cols: 2, rows: 3 })).toEqual({
      x: -192,
      y: -32,
      width: 320,
      height: 160,
    });
  });
});

describe('roadCentreLines', () => {
  it('marks the middle of a two-tile road but not its crossing', () => {
    const map = parseCityMap(['.##.', '####', '####', '.##.'], legend);
    const lines = roadCentreLines(map);
    // Arms: north (row 0) and south (row 3) run along rows; west/east (col 0, 3) along cols.
    expect(lines).toHaveLength(4);
  });

  it('ignores single and three-tile-wide roads', () => {
    expect(roadCentreLines(parseCityMap(['#.#'], legend))).toHaveLength(0);
    expect(roadCentreLines(parseCityMap(['###', '###', '###'], legend))).toHaveLength(0);
  });
});

describe('speedLimitAt', () => {
  it('converts the limit of the ground under a point to world pixels per second', () => {
    const slow = { '.': { ground: { ...grass, speedLimitKmh: 40 } }, '#': { ground: road } };
    const map = parseCityMap(['.#'], slow);
    const limitAt = (col: number) => map.speedLimitAt(tileCenterToWorld({ col, row: 0 }));
    expect(speedToKmh(limitAt(0)!)).toBeCloseTo(40);
    expect(limitAt(1)).toBeUndefined();
    expect(limitAt(5)).toBeUndefined();
  });
});
