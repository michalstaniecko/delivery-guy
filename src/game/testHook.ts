import type { Damage } from '../core/car/damage';
import type { CarState } from '../core/car/types';
import type { TileCoord } from '../core/iso';
import type { Places } from '../core/delivery/places';
import type { ShiftState } from '../core/delivery/shift';
import type { CityMap } from '../core/map/cityMap';
import type { DrivingRecord } from '../core/roadRules/drivingRecord';
import type { StreetProp } from '../core/props/streetProps';
import type { TrafficVehicle } from '../core/traffic/trafficVehicle';
import type { Guidance } from './delivery/TargetGuide';

/** View and minimal control of the running game for Playwright tests (`window.__DG__`). */
export interface TestHook {
  getCar(): CarState;
  /** Puts the car on a tile, parked or already moving, to skip the drive before the part under test. */
  placeCar(tile: TileCoord, heading: number, speed?: number, damage?: Damage): void;
  /** Everyone else on the roads. */
  getTraffic(): readonly TrafficVehicle[];
  /** Hydrants, lamps, café tables and the like, standing or knocked over. */
  getProps(): readonly StreetProp[];
  /** Overrides the density from the settings, from 0 to 1, until the page is reloaded. */
  setTrafficDensity(density: number): void;
  /** Alpha of the building or tree on a tile, or undefined when there is none. */
  getTallObjectAlpha(tile: TileCoord): number | undefined;
  /** The delivery shift in progress, or undefined on a map without places. */
  getShift(): ShiftState | undefined;
  /** Distance in lane and offences of the shift in progress. */
  getDrivingRecord(): DrivingRecord;
  /** What now leads to the targets, or undefined on a map without places. */
  getGuidance(): Guidance | undefined;
  /** Hides all that stands on the ground or is written over it, until the page is reloaded. */
  showOnlyGround(): void;
  /** Magnification of the driving camera. */
  getZoom(): number;
  places: Places | undefined;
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
