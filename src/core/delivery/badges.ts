import { SIMULATION } from '../car/simulation';
import type { Vec2 } from '../iso';
import type { ScreenRect } from '../screenRect';
import type { GuidedTarget, Size } from './targets';

export interface BadgeRequest {
  target: GuidedTarget;
  /** Where the middle of the badge should be. */
  anchor: Vec2;
  size: Size;
  isAtEdge: boolean;
}

/** A name badge, by its centre, with the direction of its arrow. */
export interface Badge extends Vec2 {
  id: string;
  /** Radians, clockwise from the screen's right. */
  angle: number;
  isNearest: boolean;
  /** Beside a mark on the edge of the window rather than over the target. */
  isAtEdge: boolean;
  /** How far down the badge was moved to make room for another; negative when moved up. */
  shiftY: number;
}

const BADGE_GAP = 18;
/** Between the middle of a badge and an obstacle below it, with room for its arrow. */
const ABOVE_OBSTACLE = 52;
const SHOWN_METRES_STEP = 5;

/**
 * Puts badges as near to their anchors as fits inside `view` without covering one another
 * or `obstacle`, which stands at the bottom of the window.
 */
export function layoutBadges(
  requests: readonly BadgeRequest[],
  view: ScreenRect,
  obstacle?: ScreenRect,
): Badge[] {
  const placed = requests.map((request): PlacedBadge => {
    const { anchor, size } = request;
    const x = clamp(anchor.x, view.x + size.width / 2, view.x + view.width - size.width / 2);
    const isOverObstacle =
      obstacle !== undefined &&
      x + size.width / 2 + BADGE_GAP > obstacle.x &&
      x - size.width / 2 - BADGE_GAP < obstacle.x + obstacle.width;
    const viewBottom = view.y + view.height;
    const bottom = isOverObstacle ? Math.min(viewBottom, obstacle.y - ABOVE_OBSTACLE) : viewBottom;
    const y = clamp(anchor.y, view.y, bottom);
    return { request, x, y, unshiftedY: y, bottom };
  });
  return stackOverlapping(placed).map(({ request, x, y, unshiftedY }) => {
    const { id, position, isNearest } = request.target;
    const angle = Math.atan2(position.y - y, position.x - x);
    const { isAtEdge } = request;
    return { id, x, y, angle, isNearest, isAtEdge, shiftY: y - unshiftedY };
  });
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

function clamp(value: number, min: number, max: number): number {
  return min > max ? (min + max) / 2 : Math.min(Math.max(value, min), max);
}

interface PlacedBadge extends Vec2 {
  request: BadgeRequest;
  unshiftedY: number;
  /** As low as it may go. */
  bottom: number;
}

/** Moves badges down off those above them, then back up where that ran past their `bottom`. */
function stackOverlapping(badges: readonly PlacedBadge[]): PlacedBadge[] {
  const downwards: PlacedBadge[] = [];
  for (const badge of [...badges].sort((a, b) => a.y - b.y)) {
    const lowestFree = downwards
      .filter((above) => shareColumn(above, badge))
      .map((above) => above.y + verticalSpacing(above, badge));
    downwards.push({ ...badge, y: Math.max(badge.y, ...lowestFree) });
  }
  const upwards: PlacedBadge[] = [];
  for (const badge of downwards.sort((a, b) => b.y - a.y)) {
    const highestFree = upwards
      .filter((below) => shareColumn(below, badge))
      .map((below) => below.y - verticalSpacing(below, badge));
    upwards.push({ ...badge, y: Math.min(badge.y, badge.bottom, ...highestFree) });
  }
  return upwards;
}

function shareColumn(a: PlacedBadge, b: PlacedBadge): boolean {
  const spacing = (a.request.size.width + b.request.size.width) / 2 + BADGE_GAP;
  return Math.abs(a.x - b.x) < spacing;
}

function verticalSpacing(a: PlacedBadge, b: PlacedBadge): number {
  return (a.request.size.height + b.request.size.height) / 2 + BADGE_GAP;
}
