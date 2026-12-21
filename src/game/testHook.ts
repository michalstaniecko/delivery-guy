import type { CarState } from '../core/car/types';
import type { CityMap } from '../core/map/cityMap';

/** Read-only view of the running game for Playwright tests (`window.__DG__`). */
export interface TestHook {
  getCar(): CarState;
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
