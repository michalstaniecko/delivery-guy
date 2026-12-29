import { gridHeading, worldToTile, type GridDirection, type TileCoord } from '../iso';
import type { MapLegend } from '../world/elements';
import { parseShiftGoals, type ShiftGoals } from '../delivery/shift';
import { parsePlaces, type Places, type PlacesFile } from '../delivery/places';
import type { PropCatalogue } from '../props/propCatalogue';
import { parseStreetLayer, type PropPlacement } from '../props/streetLayer';
import { parseCityMap, type CityMap } from './cityMap';

/** Shape of `public/assets/world/maps/*.json`. */
export interface LevelFile {
  /** Folder in `climates/` with the look of the city; the green one when left out. */
  climate?: string;
  spawn: { col: number; row: number; direction: GridDirection };
  /** One string per map row, one character per tile. */
  layout: readonly string[];
  /** Street furniture, drawn like `layout`; a space leaves a tile empty. */
  street?: readonly string[];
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
  props: readonly PropPlacement[];
  /** Undefined on a map for driving around only. */
  delivery?: Delivery;
}

export function parseLevel(
  { spawn, layout, street, places, shift }: LevelFile,
  legend: MapLegend,
  catalogue: PropCatalogue,
): Level {
  const map = parseCityMap(layout, legend);
  const { col, row, direction } = spawn;
  const heading = gridHeading(direction);
  if (!map.isClearTile(col, row)) {
    throw new Error(`The car cannot spawn on the solid tile at col ${col}, row ${row}`);
  }
  const props = street ? parseStreetLayer(street, map, catalogue) : [];
  const delivery = places && parseDelivery(places, shift, map);
  if (delivery) assertPlacesAreFree(delivery.places, props);
  return { map, spawn: { tile: { col, row }, heading }, props, ...(delivery && { delivery }) };
}

function parseDelivery(places: PlacesFile, shift: ShiftGoals | undefined, map: CityMap): Delivery {
  if (!shift) throw new Error('A map with places needs the time goals in `shift`');
  return { places: parsePlaces(places, map), goals: parseShiftGoals(shift) };
}

/** A car stops on a place, so nothing may stand there. */
function assertPlacesAreFree({ depot, deliveries }: Places, props: readonly PropPlacement[]): void {
  for (const { kind, position } of props) {
    const { col, row } = worldToTile(position);
    const covered = [depot, ...deliveries].find(
      (place) =>
        col >= place.col &&
        col < place.col + place.cols &&
        row >= place.row &&
        row < place.row + place.rows,
    );
    if (covered) throw new Error(`Street prop '${kind.id}' stands on place '${covered.id}'`);
  }
}
