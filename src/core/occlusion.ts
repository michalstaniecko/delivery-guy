import { carCorners } from './car/carBody';
import type { CarSpec } from './car/carSpec';
import type { CarState } from './car/types';
import { TILE_HEIGHT, worldToScreen, type Vec2 } from './iso';
import {
  convexHull,
  movePolygon,
  polygonsOverlap,
  separationOf,
  type ConvexPolygon,
} from './polygon';
import type { ObjectElement } from './world/elements';

export const OCCLUSION_TUNING = {
  /** Shallower overlaps leave the car readable, so nothing fades for them. */
  minOverlapDepth: 5,
  fadedAlpha: 0.3,
  /** Seconds to go from opaque to fully faded; short enough to keep up with a car at top speed. */
  fadeDuration: 0.2,
} as const;

/** Depth between neighbouring diagonals of tiles; a larger shift would pass other objects. */
const NEXT_DIAGONAL = TILE_HEIGHT / 2;

/** Something drawn at a depth, with its outline on screen. */
export interface Silhouette {
  depth: number;
  outline: ConvexPolygon;
  /** Area covered on the ground in world space, when things may come closer than a tile to it. */
  footprint?: ConvexPolygon;
}

/** Screen outline of a solid that stands on `groundOutline` and rises `height` pixels. */
function extrudedSilhouette(groundOutline: readonly Vec2[], height: number): ConvexPolygon {
  const top = groundOutline.map(({ x, y }) => ({ x, y: y - height }));
  return convexHull([...groundOutline, ...top]);
}

export function carSilhouette(car: CarState, spec: CarSpec): Silhouette {
  const footprint = carCorners(car, spec);
  return {
    depth: worldToScreen(car.position).y,
    outline: extrudedSilhouette(footprint.map(worldToScreen), spec.bodyHeight),
    footprint,
  };
}

/** Silhouette of a world element whose anchor stands at `world`. */
export function objectSilhouette({ outline, footprint }: ObjectElement, world: Vec2): Silhouette {
  const base = worldToScreen(world);
  return {
    depth: base.y,
    outline: movePolygon(outline, base),
    ...(footprint && { footprint: movePolygon(footprint, world) }),
  };
}

/**
 * Depth at which to draw `object` so that it is on the right side of `target`. Comparing the
 * middles fails for a long car beside a tree trunk: the trunk can be level with the front of the
 * car, thus further down the screen than its middle, and still stand behind its flank.
 */
export function depthBeside(object: Silhouette, target: Silhouette): number {
  if (!object.footprint || !target.footprint) return object.depth;
  if (!isLevelWith(object.footprint, target.footprint)) return object.depth;
  const { normal } = separationOf(object.footprint, target.footprint);
  const isInFront = normal.y < 0;
  if (isInFront === object.depth > target.depth) return object.depth;
  const depth = target.depth + (isInFront ? 1 : -1);
  return Math.abs(depth - object.depth) < NEXT_DIAGONAL ? depth : object.depth;
}

function isLevelWith(a: ConvexPolygon, b: ConvexPolygon): boolean {
  const heights = (polygon: ConvexPolygon) => polygon.map(({ y }) => y);
  return (
    Math.max(...heights(a)) > Math.min(...heights(b)) &&
    Math.min(...heights(a)) < Math.max(...heights(b))
  );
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
