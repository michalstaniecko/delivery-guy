import type { TileCoord } from '../iso';
import type { MapLegend } from '../world/elements';
import { parseShiftGoals, type ShiftGoals } from '../delivery/shift';
import { parsePlaces, type Places, type PlacesFile } from '../delivery/places';
import { parseCityMap, type CityMap } from './cityMap';

/** Headings of a car driving along the tile grid, see `core/iso`. */
const HEADINGS = {
  '+col': -Math.PI / 4,
  '-col': (3 * Math.PI) / 4,
  '+row': (-3 * Math.PI) / 4,
  '-row': Math.PI / 4,
} as const;

/** Shape of `public/assets/world/maps/*.json`. */
export interface LevelFile {
  spawn: { col: number; row: number; direction: keyof typeof HEADINGS };
  /** One string per map row, one character per tile. */
  layout: readonly string[];
  /** Where parcels are loaded and delivered; a map without it is for driving around only. */
  places?: PlacesFile;
  /** Time goals of the delivery; required together with `places`. */
  shift?: ShiftGoals;
}

/** What there is to deliver on a map, and how fast. */
export interface Delivery {
  places: Places;
  goals: ShiftGoals;
}

export interface Level {
  map: CityMap;
  spawn: { tile: TileCoord; heading: number };
  /** Undefined on a map for driving around only. */
  delivery?: Delivery;
}

export function parseLevel({ spawn, layout, places, shift }: LevelFile, legend: MapLegend): Level {
  const map = parseCityMap(layout, legend);
  const { col, row, direction } = spawn;
  const heading = HEADINGS[direction];
  if (heading === undefined) throw new Error(`Unknown spawn direction '${direction}'`);
  if (!map.isClearTile(col, row)) {
    throw new Error(`The car cannot spawn on the solid tile at col ${col}, row ${row}`);
  }
  return {
    map,
    spawn: { tile: { col, row }, heading },
    ...(places && { delivery: parseDelivery(places, shift, map) }),
  };
}

function parseDelivery(places: PlacesFile, shift: ShiftGoals | undefined, map: CityMap): Delivery {
  if (!shift) throw new Error('A map with places needs the time goals in `shift`');
  return { places: parsePlaces(places, map), goals: parseShiftGoals(shift) };
}
