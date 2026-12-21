import { footprint } from './car/carPhysics';
import type { CarState } from './car/types';
import { worldToScreen } from './iso';
import { extrudedSilhouette } from './map/tallShapes';
import { polygonsOverlap, type ConvexPolygon } from './polygon';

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

export function carSilhouette(car: CarState): Silhouette {
  return {
    depth: worldToScreen(car.position).y,
    outline: extrudedSilhouette(footprint(car).map(worldToScreen), OCCLUSION_TUNING.carHeight),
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
