import { SIMULATION } from '../car/simulation';
import type { Vec2 } from '../iso';
import type { ScreenRect } from '../screenRect';
import type { PointerMode } from '../settings/settings';
import { pointAtOffscreen } from './edgePointer';

export interface Size {
  width: number;
  height: number;
}

/** A place to drive to, as seen in the window. */
export interface WaypointTarget {
  id: string;
  /** Where the arrow points, in window pixels. */
  position: Vec2;
  /** Where the badge hovers while the target is in view. */
  badgeAnchor: Vec2;
  badgeSize: Size;
  /** Straight line from the car, in world pixels. */
  distance: number;
  /** Shown in every mode, and never the nearest while there are other targets. */
  isPermanent: boolean;
}

/** A name badge, by its centre, with the direction of its arrow. */
export interface Waypoint extends Vec2 {
  id: string;
  /** Radians, clockwise from the screen's right. */
  angle: number;
  isNearest: boolean;
  isAtEdge: boolean;
  /** How far down the badge was moved to make room for another; negative when moved up. */
  shiftY: number;
}

const BADGE_GAP = 18;
const SHOWN_METRES_STEP = 5;

/**
 * Hangs a badge over each target in view and, as `mode` allows, puts one at the edge
 * of `view` for each target outside it; permanent targets get one in every mode. Badges stay whole inside the sides of `view`
 * and never cover one another.
 */
export function layoutWaypoints(
  targets: readonly WaypointTarget[],
  view: ScreenRect,
  mode: PointerMode,
): Waypoint[] {
  const passing = targets.filter(({ isPermanent }) => !isPermanent);
  const nearest = nearestOf(passing.length > 0 ? passing : targets);
  const badges = targets.flatMap((target): Badge[] => {
    const edge = pointAtOffscreen(target.badgeAnchor, narrowBy(view, target.badgeSize.width));
    const isNearest = target === nearest;
    const isAllowed = mode === 'all' || (mode === 'nearest' && isNearest) || target.isPermanent;
    if (edge && !isAllowed) return [];
    const { x, y } = edge ?? target.badgeAnchor;
    return [{ target, x, y, unshiftedY: y, isNearest, isAtEdge: edge !== undefined }];
  });
  return stackOverlapping(badges, view.y + view.height).map(
    ({ target, x, y, unshiftedY, isNearest, isAtEdge }) => ({
      id: target.id,
      x,
      y,
      angle: Math.atan2(target.position.y - y, target.position.x - x),
      isNearest,
      isAtEdge,
      shiftY: y - unshiftedY,
    }),
  );
}

/** Point `gap` away from the border of a box centred at the origin, in the direction `angle`. */
export function pointAroundBox({ width, height }: Size, angle: number, gap: number): Vec2 {
  const direction = { x: Math.cos(angle), y: Math.sin(angle) };
  const reach = Math.min(
    (width / 2 + gap) / Math.abs(direction.x),
    (height / 2 + gap) / Math.abs(direction.y),
  );
  return { x: direction.x * reach, y: direction.y * reach };
}

/** Distance for the player, in metres, coarse enough not to flicker while driving. */
export function shownMetres(distance: number): number {
  const metres = distance / SIMULATION.pixelsPerMetre;
  return Math.round(metres / SHOWN_METRES_STEP) * SHOWN_METRES_STEP;
}

function narrowBy(view: ScreenRect, width: number): ScreenRect {
  return { ...view, x: view.x + width / 2, width: Math.max(1, view.width - width) };
}

interface Badge extends Vec2 {
  target: WaypointTarget;
  unshiftedY: number;
  isNearest: boolean;
  isAtEdge: boolean;
}

function nearestOf(targets: readonly WaypointTarget[]): WaypointTarget | undefined {
  return targets.reduce<WaypointTarget | undefined>(
    (nearest, target) => (nearest && nearest.distance <= target.distance ? nearest : target),
    undefined,
  );
}

/** Moves badges down off those above them, then back up where that ran past `bottom`. */
function stackOverlapping(badges: readonly Badge[], bottom: number): Badge[] {
  const downwards: Badge[] = [];
  for (const badge of [...badges].sort((a, b) => a.y - b.y)) {
    const lowestFree = downwards
      .filter((above) => shareColumn(above, badge))
      .map((above) => above.y + verticalSpacing(above, badge));
    downwards.push({ ...badge, y: Math.max(badge.y, ...lowestFree) });
  }
  const upwards: Badge[] = [];
  for (const badge of downwards.sort((a, b) => b.y - a.y)) {
    const highestFree = upwards
      .filter((below) => shareColumn(below, badge))
      .map((below) => below.y - verticalSpacing(below, badge));
    upwards.push({ ...badge, y: Math.min(badge.y, bottom, ...highestFree) });
  }
  return upwards;
}

function shareColumn(a: Badge, b: Badge): boolean {
  const spacing = (a.target.badgeSize.width + b.target.badgeSize.width) / 2 + BADGE_GAP;
  return Math.abs(a.x - b.x) < spacing;
}

function verticalSpacing(a: Badge, b: Badge): number {
  return (a.target.badgeSize.height + b.target.badgeSize.height) / 2 + BADGE_GAP;
}
