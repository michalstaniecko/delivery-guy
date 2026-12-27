import { describe, expect, it } from 'vitest';
import { growRect, rectsOverlap } from '../screenRect';
import { itemsIn, splitIntoChunks } from './mapChunks';

const bounds = { x: -768, y: -32, width: 2048, height: 1024 };
const CHUNK_SIZE = 500;
const CHUNK_OVERLAP = 2;
const chunks = splitIntoChunks(bounds, CHUNK_SIZE, CHUNK_OVERLAP);

describe('splitIntoChunks', () => {
  it('covers the bounds, with chunks that reach into their neighbours only by the overlap', () => {
    const cores = chunks.map((area) => growRect(area, -CHUNK_OVERLAP));
    const covered = cores.reduce((sum, { width, height }) => sum + width * height, 0);
    expect(covered).toBe(bounds.width * bounds.height);
    for (const core of cores) {
      expect(Math.max(core.width, core.height)).toBeLessThanOrEqual(CHUNK_SIZE);
      expect(cores.filter((other) => rectsOverlap(other, core))).toHaveLength(1);
    }
  });
});

describe('itemsIn', () => {
  it('keeps the order of everything that reaches into the area', () => {
    const itemAt = (x: number) => ({ area: { x, y: 0, width: 10, height: 10 } });
    const items = [itemAt(95), itemAt(200), itemAt(5), itemAt(-20)];
    expect(itemsIn(items, { x: 0, y: 0, width: 100, height: 100 })).toEqual([items[0], items[2]]);
  });
});
