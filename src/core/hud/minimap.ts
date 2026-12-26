import { SIMULATION } from '../car/simulation';
import type { Vec2 } from '../iso';
import { growRect, rectsOverlap, type ScreenRect } from '../screenRect';
import { spreadAlong, type Stretch } from './spreadAlong';

/** From the middle of the minimap to its edge. */
const RANGE_METRES = 105;
/** From the edge to the marks of targets beyond it. */
const MARK_INSET = 11;
const MARK_GAP = 1;

export interface MinimapTarget {
  id: string;
  position: Vec2;
  /** Of its mark. */
  radius: number;
}

/**
 * The surroundings of the car in a circle, seen straight from above but turned like the game's
 * view, so that a street that runs up and right on screen does so here too.
 */
export class MinimapProjection {
  readonly centre: Vec2;
  readonly radius: number;
  /** Minimap pixels per world pixel. */
  readonly scale: number;

  constructor(
    area: ScreenRect,
    private readonly car: Vec2,
  ) {
    this.radius = Math.min(area.width, area.height) / 2;
    this.centre = { x: area.x + area.width / 2, y: area.y + area.height / 2 };
    this.scale = this.radius / (RANGE_METRES * SIMULATION.pixelsPerMetre);
  }

  fromWorld({ x, y }: Vec2): Vec2 {
    return {
      x: this.centre.x + (x - this.car.x) * this.scale,
      y: this.centre.y + (y - this.car.y) * this.scale,
    };
  }

  /** Middles of the marks; for targets beyond the minimap they are at its edge, side by side. */
  marks(targets: readonly MinimapTarget[]): Map<string, Vec2> {
    const marks = new Map<string, Vec2>();
    const beyond: (Stretch & { id: string })[] = [];
    const reach = this.radius - MARK_INSET;
    for (const { id, position, radius } of targets) {
      const at = this.fromWorld(position);
      const dx = at.x - this.centre.x;
      const dy = at.y - this.centre.y;
      if (Math.hypot(dx, dy) <= reach) marks.set(id, at);
      else beyond.push({ id, at: Math.atan2(dy, dx) * reach, length: 2 * radius });
    }
    for (const { id, at } of spreadAlong(2 * Math.PI * reach, beyond, MARK_GAP)) {
      marks.set(id, {
        x: this.centre.x + Math.cos(at / reach) * reach,
        y: this.centre.y + Math.sin(at / reach) * reach,
      });
    }
    return marks;
  }
}

export interface Pin {
  id: string;
  at: Vec2;
  /** Left out for a pin that only takes up room. */
  labelSize?: { width: number; height: number };
}

const PIN_RADIUS = 7;
const LABEL_GAP = 2;

/**
 * Finds the centre of each pin's label beside, above or below it, where it covers neither a pin
 * nor a label of an earlier one. The first label may cover pins if it has to; any other that
 * fits in none of the `areas` is left out.
 */
export function placeLabels(pins: readonly Pin[], areas: readonly ScreenRect[]): Map<string, Vec2> {
  const taken = new Map(
    pins.map(({ id, at }) => [id, growRect({ ...at, width: 0, height: 0 }, PIN_RADIUS)]),
  );
  const first = pins.find(({ labelSize }) => labelSize);
  const labels = new Map<string, Vec2>();
  const isFree = (label: ScreenRect) =>
    ![...taken.values()].some((rect) => rectsOverlap(rect, label));
  for (const { id, at, labelSize } of pins) {
    if (!labelSize) continue;
    const { width, height } = labelSize;
    const aside = PIN_RADIUS + LABEL_GAP + width / 2;
    const away = PIN_RADIUS + height / 2;
    const spotsInside = [
      { x: at.x + aside, y: at.y },
      { x: at.x - aside, y: at.y },
      { x: at.x, y: at.y - away },
      { x: at.x, y: at.y + away },
    ].filter((centre) => areas.some((area) => contains(area, rectAround(centre, width, height))));
    const freeSpot = spotsInside.find((centre) => isFree(rectAround(centre, width, height)));
    const spot = freeSpot ?? (id === first?.id ? spotsInside[0] : undefined);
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
