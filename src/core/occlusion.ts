import { carCorners } from './car/carBody';
import type { CarSpec } from './car/carSpec';
import type { CarState } from './car/types';
import { worldToScreen, type Vec2 } from './iso';
import { convexHull, polygonsOverlap, type ConvexPolygon } from './polygon';
import type { ObjectElement } from './world/elements';

export const OCCLUSION_TUNING = {
  /** Height of the pickup's body on screen. */
  carHeight: 28,
  /** Shallower overlaps leave the car readable, so nothing fades for them. */
  minOverlapDepth: 5,
  fadedAlpha: 0.3,
  /** Seconds to go from opaque to fully faded; short enough to keep up with a car at top speed. */
  fadeDuration: 0.2,
} as const;

/** Something drawn at a depth, with its outline on screen. */
export interface Silhouette {
  depth: number;
  outline: ConvexPolygon;
}

/** Screen outline of a solid that stands on `groundOutline` and rises `height` pixels. */
function extrudedSilhouette(groundOutline: readonly Vec2[], height: number): ConvexPolygon {
  const top = groundOutline.map(({ x, y }) => ({ x, y: y - height }));
  return convexHull([...groundOutline, ...top]);
}

export function carSilhouette(car: CarState, spec: CarSpec): Silhouette {
  return {
    depth: worldToScreen(car.position).y,
    outline: extrudedSilhouette(
      carCorners(car, spec).map(worldToScreen),
      OCCLUSION_TUNING.carHeight,
    ),
  };
}

/** Silhouette of a world element whose anchor stands at `world`. */
export function objectSilhouette({ outline }: ObjectElement, world: Vec2): Silhouette {
  const base = worldToScreen(world);
  return {
    depth: base.y,
    outline: outline.map(({ x, y }) => ({ x: base.x + x, y: base.y + y })),
  };
}

/** Whether `object` is drawn over `target` and covers a noticeable part of it. */
export function occludes(object: Silhouette, target: Silhouette): boolean {
  return (
    object.depth > target.depth &&
    polygonsOverlap(object.outline, target.outline, OCCLUSION_TUNING.minOverlapDepth)
  );
}

/** Next alpha of an object that fades out while it hides the car and back in afterwards. */
export function stepOccluderAlpha(alpha: number, isOccluding: boolean, dt: number): number {
  const { fadedAlpha, fadeDuration } = OCCLUSION_TUNING;
  const maxChange = ((1 - fadedAlpha) / fadeDuration) * dt;
  return isOccluding ? Math.max(alpha - maxChange, fadedAlpha) : Math.min(alpha + maxChange, 1);
}
