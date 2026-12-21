import type { CarState } from '../core/car/types';
import type { TileCoord } from '../core/iso';
import type { CityMap } from '../core/map/cityMap';

/** View and minimal control of the running game for Playwright tests (`window.__DG__`). */
export interface TestHook {
  getCar(): CarState;
  /** Parks the car on a tile, to skip a long drive before the part under test. */
  placeCar(tile: TileCoord, heading: number): void;
  /** Alpha of the building or tree on a tile, or undefined when there is none. */
  getTallObjectAlpha(tile: TileCoord): number | undefined;
  map: CityMap;
}

declare global {
  interface Window {
    __DG__?: TestHook;
  }
}

export function exposeTestHook(hook: TestHook): void {
  window.__DG__ = hook;
}
