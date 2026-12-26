import { describe, expect, it } from 'vitest';
import { parseWorldElements } from '../world/elements';
import { readElementsFile } from '../world/worldFiles';
import { findCityBlocks, isRectangular } from './cityBlocks';
import { parseCityMap } from './cityMap';

const { legend } = parseWorldElements(readElementsFile());
const blocksOf = (rows: string[]) => findCityBlocks(parseCityMap(rows, legend));

describe('findCityBlocks', () => {
  it('finds the blocks between the streets, whatever covers them', () => {
    const blocks = blocksOf(['.~#..', '..#..', '#####', '..#::']);
    expect(blocks).toHaveLength(4);
    expect(blocks.every(isRectangular)).toBe(true);
    expect(blocks.map(({ left, top, cols, rows }) => [left, top, cols, rows])).toContainEqual([
      3, 0, 2, 2,
    ]);
  });

  it('tells a block with a notch from a rectangle', () => {
    const blocks = blocksOf(['...', '.#.']);
    expect(blocks).toMatchObject([{ left: 0, top: 0, cols: 3, rows: 2 }]);
    expect(isRectangular(blocks[0]!)).toBe(false);
  });
});
