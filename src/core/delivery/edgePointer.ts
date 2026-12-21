import type { Vec2 } from '../iso';
import type { ScreenRect } from '../screenRect';

/** Where on the edge of `view` to point at something outside it, and in which direction. */
export interface EdgePointer extends Vec2 {
  /** Radians, clockwise from the screen's right. */
  angle: number;
}

/** Returns undefined when `target` is inside `view`, so it needs no pointer. */
export function pointAtOffscreen(target: Vec2, view: ScreenRect): EdgePointer | undefined {
  const centre = { x: view.x + view.width / 2, y: view.y + view.height / 2 };
  const dx = target.x - centre.x;
  const dy = target.y - centre.y;
  const overshoot = Math.max(Math.abs(dx) / (view.width / 2), Math.abs(dy) / (view.height / 2));
  if (overshoot <= 1) return undefined;
  return {
    x: centre.x + dx / overshoot,
    y: centre.y + dy / overshoot,
    angle: Math.atan2(dy, dx),
  };
}
