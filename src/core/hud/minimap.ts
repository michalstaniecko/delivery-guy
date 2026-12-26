import { worldToScreen, type Vec2 } from '../iso';
import { mapScreenBounds, type CityMap } from '../map/cityMap';
import { growRect, rectsOverlap, type ScreenRect } from '../screenRect';

export interface MinimapProjection {
  /** Minimap pixels per pixel of the full-size map. */
  scale: number;
  /** From the full-size map, as drawn on screen, to the minimap. */
  fromMap(point: Vec2): Vec2;
  fromWorld(point: Vec2): Vec2;
}

/** Fits the whole map in the middle of `area`, seen from the same side as in the game. */
export function projectMinimap(
  map: Pick<CityMap, 'cols' | 'rows'>,
  area: ScreenRect,
): MinimapProjection {
  const bounds = mapScreenBounds(map);
  const scale = Math.min(area.width / bounds.width, area.height / bounds.height);
  const left = area.x + (area.width - bounds.width * scale) / 2;
  const top = area.y + (area.height - bounds.height * scale) / 2;
  const fromMap = ({ x, y }: Vec2) => ({
    x: left + (x - bounds.x) * scale,
    y: top + (y - bounds.y) * scale,
  });
  return { scale, fromMap, fromWorld: (point) => fromMap(worldToScreen(point)) };
}

export interface Pin {
  id: string;
  at: Vec2;
  labelSize: { width: number; height: number };
}

const PIN_RADIUS = 7;
const LABEL_GAP = 2;

/**
 * Finds the centre of each pin's label beside, above or below it, where it covers neither a pin
 * nor a label of an earlier one. The first label may cover pins if it has to; any other that
 * fits nowhere inside `area` is left out.
 */
export function placeLabels(pins: readonly Pin[], area: ScreenRect): Map<string, Vec2> {
  const taken = new Map(
    pins.map(({ id, at }) => [id, growRect({ ...at, width: 0, height: 0 }, PIN_RADIUS)]),
  );
  const labels = new Map<string, Vec2>();
  const isFree = (label: ScreenRect) =>
    ![...taken.values()].some((rect) => rectsOverlap(rect, label));
  for (const { id, at, labelSize } of pins) {
    const { width, height } = labelSize;
    const aside = PIN_RADIUS + LABEL_GAP + width / 2;
    const away = PIN_RADIUS + height / 2;
    const spotsInside = [
      { x: at.x + aside, y: at.y },
      { x: at.x - aside, y: at.y },
      { x: at.x, y: at.y - away },
      { x: at.x, y: at.y + away },
    ].filter((centre) => contains(area, rectAround(centre, width, height)));
    const freeSpot = spotsInside.find((centre) => isFree(rectAround(centre, width, height)));
    const spot = freeSpot ?? (id === pins[0]!.id ? spotsInside[0] : undefined);
    if (!spot) continue;
    labels.set(id, spot);
    taken.set(`label of ${id}`, rectAround(spot, width, height));
  }
  return labels;
}

function rectAround({ x, y }: Vec2, width: number, height: number): ScreenRect {
  return { x: x - width / 2, y: y - height / 2, width, height };
}

function contains(outer: ScreenRect, inner: ScreenRect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}
