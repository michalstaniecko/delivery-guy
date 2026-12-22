import { describe, expect, it } from 'vitest';
import { TILE_HEIGHT, TILE_WIDTH, tileCenterToWorld, worldToScreen } from '../iso';
import { growRect, rectsOverlap } from '../screenRect';
import { mapScreenBounds, parseCityMap } from './cityMap';
import { splitIntoChunks } from './mapChunks';

const legend = { '.': { ground: { id: 'grass', group: 'grass', images: ['g'], solid: false } } };
const map = parseCityMap(Array<string>(12).fill('.'.repeat(20)), legend);
const bounds = mapScreenBounds(map);
const CHUNK_SIZE = 500;
const OVERLAP = 2;
const CHUNK_OVERLAP = 2;
const chunks = splitIntoChunks(map, bounds, CHUNK_SIZE, OVERLAP, CHUNK_OVERLAP);

describe('splitIntoChunks', () => {
  it('covers the bounds, with chunks that reach into their neighbours only by the overlap', () => {
    const cores = chunks.map(({ area }) => growRect(area, -CHUNK_OVERLAP));
    const covered = cores.reduce((sum, { width, height }) => sum + width * height, 0);
    expect(covered).toBe(bounds.width * bounds.height);
    for (const core of cores) {
      expect(Math.max(core.width, core.height)).toBeLessThanOrEqual(CHUNK_SIZE);
      expect(cores.filter((other) => rectsOverlap(other, core))).toHaveLength(1);
    }
  });

  it('gives each chunk every tile whose image reaches into it, back to front', () => {
    for (const { area, tiles } of chunks) {
      const expected = [...map.tilesBackToFront()].filter((tile) => {
        const centre = worldToScreen(tileCenterToWorld(tile));
        const diamond = {
          x: centre.x - TILE_WIDTH / 2,
          y: centre.y - TILE_HEIGHT / 2,
          width: TILE_WIDTH,
          height: TILE_HEIGHT,
        };
        return rectsOverlap(growRect(diamond, OVERLAP), area);
      });
      const names = (list: typeof expected) => list.map(({ col, row }) => `${col},${row}`);
      expect(names(tiles)).toEqual(expect.arrayContaining(names(expected)));
      const depths = tiles.map(({ col, row }) => col + row);
      expect(depths).toEqual([...depths].sort((a, b) => a - b));
    }
  });
});
