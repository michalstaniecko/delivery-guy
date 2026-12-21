import { describe, expect, it } from 'vitest';
import {
  TILE_HEIGHT,
  TILE_WIDTH,
  headingToFrame,
  headingToVector,
  screenToWorld,
  tileCenterToWorld,
  worldToScreen,
  worldToTile,
  worldToTileFloat,
} from './iso';

describe('projection', () => {
  it('halves the y axis on screen and restores it back', () => {
    const world = { x: 30, y: 80 };
    expect(worldToScreen(world)).toEqual({ x: 30, y: 40 });
    expect(screenToWorld(worldToScreen(world))).toEqual(world);
  });

  it('lays tiles out as 2:1 diamonds', () => {
    const origin = worldToScreen(tileCenterToWorld({ col: 0, row: 0 }));
    const nextCol = worldToScreen(tileCenterToWorld({ col: 1, row: 0 }));
    const nextRow = worldToScreen(tileCenterToWorld({ col: 0, row: 1 }));
    expect(nextCol.x - origin.x).toBe(TILE_WIDTH / 2);
    expect(nextCol.y - origin.y).toBe(TILE_HEIGHT / 2);
    expect(nextRow.x - origin.x).toBe(-TILE_WIDTH / 2);
    expect(nextRow.y - origin.y).toBe(TILE_HEIGHT / 2);
  });

  it('maps tile centres back to the same tile', () => {
    for (const tile of [
      { col: 0, row: 0 },
      { col: 5, row: 2 },
      { col: 3, row: 9 },
    ]) {
      expect(worldToTileFloat(tileCenterToWorld(tile))).toEqual(tile);
      expect(worldToTile(tileCenterToWorld(tile))).toEqual(tile);
    }
  });
});

describe('headingToFrame', () => {
  it('faces screen right at heading 0 and turns counter-clockwise', () => {
    expect(headingToFrame(0, 16)).toBe(0);
    expect(headingToFrame(Math.PI / 2, 16)).toBe(4);
    expect(headingToFrame(Math.PI, 16)).toBe(8);
  });

  it('wraps negative and full-turn headings', () => {
    expect(headingToFrame(-Math.PI / 2, 16)).toBe(12);
    expect(headingToFrame(Math.PI * 2, 16)).toBe(0);
    expect(headingToFrame(-Math.PI / 8 + 0.01, 16)).toBe(15);
  });

  it('passes through every frame in order during a full turn', () => {
    const frameCount = 128;
    const step = (Math.PI * 2) / frameCount;
    const frames = Array.from({ length: frameCount }, (_, i) =>
      headingToFrame(i * step, frameCount),
    );
    expect(frames).toEqual(Array.from({ length: frameCount }, (_, i) => i));
  });
});

describe('headingToVector', () => {
  it('points up the screen at a quarter turn', () => {
    const v = headingToVector(Math.PI / 2);
    expect(v.x).toBeCloseTo(0);
    expect(v.y).toBeCloseTo(-1);
  });
});
