import { SIMULATION } from '../car/simulation';
import type { Vec2 } from '../iso';
import { growRect, rectsOverlap, type ScreenRect } from '../screenRect';
import { spreadAlong, type Stretch } from './spreadAlong';

/** From the middle of the minimap to its edge. */
const RANGE_METRES = 90;
const MARK_INSET = 14;
/** Room for each mark along the edge. */
const MARK_WIDTH = 17;
/** The nearer a target beyond the minimap, the larger its mark. */
const MARK_SIZE = { near: 10, far: 7, farMetres: 260 } as const;

/** Where the minimap shows a target. */
export interface MinimapMark {
  at: Vec2;
  /** Direction to a target beyond the minimap, in radians clockwise from the screen's right. */
  beyond: number | undefined;
  size: number;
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

  /** Keeps the marks of targets beyond the minimap at its edge, side by side. */
  marks(targets: ReadonlyMap<string, Vec2>): Map<string, MinimapMark> {
    const marks = new Map<string, MinimapMark>();
    const beyond: (Stretch & { id: string; angle: number; size: number })[] = [];
    const reach = this.radius - MARK_INSET;
    for (const [id, target] of targets) {
      const at = this.fromWorld(target);
      const dx = at.x - this.centre.x;
      const dy = at.y - this.centre.y;
      const distance = Math.hypot(dx, dy);
      if (distance <= reach) {
        marks.set(id, { at, beyond: undefined, size: MARK_SIZE.near });
        continue;
      }
      const angle = Math.atan2(dy, dx);
      const size = this.sizeBeyond(distance);
      beyond.push({ id, angle, size, at: angle * reach, length: MARK_WIDTH });
    }
    for (const { id, angle, size, at } of spreadAlong(2 * Math.PI * reach, beyond, 0)) {
      const turn = at / reach;
      marks.set(id, {
        at: {
          x: this.centre.x + Math.cos(turn) * reach,
          y: this.centre.y + Math.sin(turn) * reach,
        },
        beyond: angle,
        size,
      });
    }
    return marks;
  }

  private sizeBeyond(distance: number): number {
    const { near, far, farMetres } = MARK_SIZE;
    const metres = distance / this.scale / SIMULATION.pixelsPerMetre;
    const farness = (metres - RANGE_METRES) / (farMetres - RANGE_METRES);
    return near + (far - near) * Math.min(Math.max(farness, 0), 1);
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
