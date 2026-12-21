import { describe, expect, it } from 'vitest';
import { CAR_TUNING } from '../car/carPhysics';
import { headingToVector, tileCenterToWorld, worldToTile, type TileCoord } from '../iso';
import type { CityMap } from './cityMap';
import { LEVEL1, loadLevel } from './level1';

const { map, spawn } = loadLevel(LEVEL1);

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
      if (cityMap.tileAt(next.col, next.row) === 'road' && !seen.has(key(next))) {
        seen.add(key(next));
        queue.push(next);
      }
    }
  }
  return seen;
}

describe('level 1', () => {
  it('is a 30×30 rectangle', () => {
    expect(map.cols).toBe(30);
    expect(map.rows).toBe(30);
  });

  it('has buildings of every height and a pond', () => {
    const floors = new Set<number>();
    let water = 0;
    for (const { col, row, cell } of map.tilesBackToFront()) {
      floors.add(map.floorsAt(col, row));
      if (cell.kind === 'water') water++;
    }
    expect([...floors].sort()).toEqual([0, 1, 2, 3, 4]);
    expect(water).toBeGreaterThan(5);
  });

  it('spawns the car on a road, facing along the road', () => {
    const { col, row } = spawn.tile;
    expect(map.tileAt(col, row)).toBe('road');
    const ahead = worldToTile({
      x: tileCenterToWorld(spawn.tile).x + headingToVector(spawn.heading).x * 128,
      y: tileCenterToWorld(spawn.tile).y + headingToVector(spawn.heading).y * 128,
    });
    expect(map.tileAt(ahead.col, ahead.row)).toBe('road');
    expect(ahead.row).toBe(row);
  });

  it('leaves room for the whole car around the spawn point', () => {
    const centre = tileCenterToWorld(spawn.tile);
    const forward = headingToVector(spawn.heading);
    const side = { x: forward.y, y: -forward.x };
    const halfLength = CAR_TUNING.carLength / 2 + 8;
    const halfWidth = CAR_TUNING.carWidth / 2 + 8;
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
    const roads = [...map.tilesBackToFront()].filter(({ cell }) => cell.kind === 'road');
    const unreachable = roads.filter(({ col, row }) => !reachable.has(`${col},${row}`));
    expect(unreachable).toEqual([]);
    expect(roads.length).toBeGreaterThan(100);
  });

  it('walls the map in with non-road tiles so roads never run off the edge', () => {
    for (let i = 0; i < 30; i++) {
      for (const [col, row] of [
        [i, 0],
        [i, 29],
        [0, i],
        [29, i],
      ] as const) {
        expect(map.tileAt(col, row)).not.toBe('road');
      }
    }
  });
});
