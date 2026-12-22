import { describe, expect, it } from 'vitest';
import { createCar } from './car/carPhysics';
import { PICKUP } from './car/carSpec';
import { TILE_HEIGHT, tileCenterToWorld, type TileCoord } from './iso';
import { parseWorldElements, type ObjectElement } from './world/elements';
import { readElementsFile } from './world/worldFiles';
import {
  carSilhouette,
  depthBeside,
  objectSilhouette,
  OCCLUSION_TUNING,
  occludes,
  stepOccluderAlpha,
} from './occlusion';

const CAR_TILE = { col: 10, row: 10 };
const car = carSilhouette(createCar(tileCenterToWorld(CAR_TILE), 0), PICKUP);

function hidesCar(element: ObjectElement, tile: TileCoord): boolean {
  return occludes(objectSilhouette(element, tileCenterToWorld(tile)), car);
}

const { legend } = parseWorldElements(readElementsFile());
const tower = legend['4']!.object!;
const bungalow = legend['1']!.object!;
const tree = legend.T!.object!;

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

describe('depthBeside', () => {
  const ALONG_COLS = -Math.PI / 4;
  const pointingDownRight = carSilhouette(
    createCar(tileCenterToWorld(CAR_TILE), ALONG_COLS),
    PICKUP,
  );
  /** Whether a tree so far from the middle of the car, in tiles, is drawn over it. */
  const isDrawnOverCar = (cols: number, rows: number, element = tree) => {
    const tile = { col: CAR_TILE.col + cols, row: CAR_TILE.row + rows };
    const object = objectSilhouette(element, tileCenterToWorld(tile));
    return depthBeside(object, pointingDownRight) > pointingDownRight.depth;
  };

  it('puts a trunk behind the flank it stands at, all along the car', () => {
    expect(isDrawnOverCar(0.35, -0.25)).toBe(false);
    expect(isDrawnOverCar(-0.35, -0.25)).toBe(false);
  });

  it('puts a trunk in front of the flank it stands at, all along the car', () => {
    expect(isDrawnOverCar(0.35, 0.25)).toBe(true);
    expect(isDrawnOverCar(-0.35, 0.25)).toBe(true);
  });

  it('never moves a wide object past its neighbours on the next diagonal', () => {
    const kiosk: ObjectElement = {
      ...tree,
      footprint: [
        { x: -60, y: 0 },
        { x: 0, y: -60 },
        { x: 60, y: 0 },
        { x: 0, y: 60 },
      ],
    };
    for (let cols = -1.5; cols <= 1.5; cols += 0.1) {
      for (let rows = -1.5; rows <= 1.5; rows += 0.1) {
        const tile = { col: CAR_TILE.col + cols, row: CAR_TILE.row + rows };
        const object = objectSilhouette(kiosk, tileCenterToWorld(tile));
        const shift = Math.abs(depthBeside(object, pointingDownRight) - object.depth);
        expect(shift).toBeLessThan(TILE_HEIGHT / 2);
      }
    }
  });

  it('leaves the depth alone when the middles already give the right order', () => {
    const inFront = objectSilhouette(tree, tileCenterToWorld({ col: 11, row: 11 }));
    expect(depthBeside(inFront, pointingDownRight)).toBe(inFront.depth);
    const building = objectSilhouette(bungalow, tileCenterToWorld({ col: 11, row: 10 }));
    expect(depthBeside(building, pointingDownRight)).toBe(building.depth);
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
