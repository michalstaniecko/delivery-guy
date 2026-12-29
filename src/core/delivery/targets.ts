import type { Vec2 } from '../iso';
import { rectContains, type ScreenRect } from '../screenRect';
import type { GuideMode } from '../settings/settings';

export interface Size {
  width: number;
  height: number;
}

/** A place to drive to, as seen in the window. */
export interface Target {
  id: string;
  /** In window pixels, also outside the window. */
  position: Vec2;
  /** Straight line from the car, in world pixels. */
  distance: number;
  /** Shown in every mode, and never the nearest while there are other targets. */
  isPermanent: boolean;
  /** The player has told the others that they go there. */
  isChosen?: boolean;
}

export interface GuidedTarget extends Target {
  /** Stands out from the others: the chosen one, or else the nearest. */
  isNearest: boolean;
  /** In the window, and not under what covers it. */
  isInView: boolean;
}

/** Targets in view are always shown; `mode` decides about the others, except for permanent ones. */
export function chooseTargets(
  targets: readonly Target[],
  window: Size,
  mode: GuideMode,
  covers: readonly ScreenRect[] = [],
): GuidedTarget[] {
  const passing = targets.filter(({ isPermanent }) => !isPermanent);
  const nearest =
    targets.find(({ isChosen }) => isChosen) ?? nearestOf(passing.length > 0 ? passing : targets);
  return targets
    .map((target) => ({
      ...target,
      isNearest: target === nearest,
      isInView:
        isWithin(window, target.position) &&
        !covers.some((cover) => rectContains(cover, target.position.x, target.position.y)),
    }))
    .filter(
      ({ isNearest, isInView, isPermanent }) =>
        isInView || isPermanent || mode === 'all' || (mode === 'nearest' && isNearest),
    );
}

function isWithin({ width, height }: Size, { x, y }: Vec2): boolean {
  return x >= 0 && x <= width && y >= 0 && y <= height;
}

function nearestOf(targets: readonly Target[]): Target | undefined {
  return targets.reduce<Target | undefined>(
    (nearest, target) => (nearest && nearest.distance <= target.distance ? nearest : target),
    undefined,
  );
}
