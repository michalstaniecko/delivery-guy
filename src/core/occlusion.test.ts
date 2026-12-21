import { describe, expect, it } from 'vitest';
import { createCar } from './car/carPhysics';
import { tileCenterToWorld, worldToScreen, type TileCoord } from './iso';
import type { MapCell } from './map/cityMap';
import { tallSilhouette } from './map/tallShapes';
import { carSilhouette, OCCLUSION_TUNING, occludes, stepOccluderAlpha } from './occlusion';

const CAR_TILE = { col: 10, row: 10 };
const car = carSilhouette(createCar(tileCenterToWorld(CAR_TILE), 0));

function hidesCar(cell: MapCell, tile: TileCoord): boolean {
  const world = tileCenterToWorld(tile);
  const outline = tallSilhouette(cell, world)!;
  return occludes({ depth: worldToScreen(world).y, outline }, car);
}

const tower: MapCell = { kind: 'building', floors: 4 };
const bungalow: MapCell = { kind: 'building', floors: 1 };
const tree: MapCell = { kind: 'tree' };

describe('occludes', () => {
  it('reports buildings and trees standing right in front of the car', () => {
    const inFront = { col: 11, row: 11 };
    expect(hidesCar(tower, inFront)).toBe(true);
    expect(hidesCar(bungalow, inFront)).toBe(true);
    expect(hidesCar(tree, inFront)).toBe(true);
  });

  it('takes the height of the building into account', () => {
    const twoTilesInFront = { col: 12, row: 12 };
    expect(hidesCar(tower, twoTilesInFront)).toBe(true);
    expect(hidesCar(bungalow, twoTilesInFront)).toBe(false);
  });

  it('ignores objects behind the car even when they overlap it on screen', () => {
    expect(hidesCar(tower, { col: 9, row: 9 })).toBe(false);
    expect(hidesCar(tree, { col: 9, row: 10 })).toBe(false);
  });

  it('ignores objects in front that stand off to the side', () => {
    expect(hidesCar(tower, { col: 13, row: 10 })).toBe(false);
  });
});

describe('tallSilhouette', () => {
  it('has no outline for flat tiles', () => {
    expect(tallSilhouette({ kind: 'road' }, { x: 0, y: 0 })).toBeUndefined();
  });
});

describe('stepOccluderAlpha', () => {
  const { fadedAlpha, fadeDuration } = OCCLUSION_TUNING;

  it('fades gradually and stops at the faded alpha', () => {
    const halfway = stepOccluderAlpha(1, true, fadeDuration / 2);
    expect(halfway).toBeCloseTo((1 + fadedAlpha) / 2);
    expect(stepOccluderAlpha(halfway, true, fadeDuration)).toBe(fadedAlpha);
  });

  it('returns to fully opaque once the car is visible', () => {
    expect(stepOccluderAlpha(fadedAlpha, false, fadeDuration / 2)).toBeLessThan(1);
    expect(stepOccluderAlpha(fadedAlpha, false, fadeDuration * 2)).toBe(1);
  });
});
