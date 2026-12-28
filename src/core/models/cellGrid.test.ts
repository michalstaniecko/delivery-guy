import { describe, expect, it } from 'vitest';
import { CellGrid, type Cell } from './cellGrid';

const overlap = (a: Cell, b: Cell) =>
  a.x < b.x + b.size && b.x < a.x + a.size && a.y < b.y + b.size && b.y < a.y + a.size;

describe('CellGrid', () => {
  it('gives places of mixed sizes that stay on the grid and never overlap', () => {
    const grid = new CellGrid(16);
    const cells = [6, 4, 5, 4, 6, 4, 4].map((size) => grid.take(size)!);
    for (const [i, cell] of cells.entries()) {
      expect(cell.x + cell.size).toBeLessThanOrEqual(16);
      expect(cell.y + cell.size).toBeLessThanOrEqual(16);
      expect(cells.slice(i + 1).some((other) => overlap(cell, other))).toBe(false);
    }
  });

  it('says when it is full, and has room again after a release', () => {
    const grid = new CellGrid(8);
    const cells = Array.from({ length: 4 }, () => grid.take(4)!);
    expect(grid.take(1)).toBeUndefined();
    grid.release(cells[2]!);
    expect(grid.take(4)).toEqual(cells[2]);
  });

  it('has no room for more than its own size', () => {
    expect(new CellGrid(4).take(5)).toBeUndefined();
  });
});
