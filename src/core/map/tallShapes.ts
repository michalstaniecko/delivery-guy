import { worldToScreen, type Vec2 } from '../iso';
import { convexHull, type ConvexPolygon } from '../polygon';
import type { MapCell } from './cityMap';

/** Dimensions, in screen pixels, of everything that rises above the ground. */
export const BUILDING_SHAPE = {
  halfWidth: 54,
  halfHeight: 27,
  floorHeight: 26,
  groundFloorExtra: 10,
} as const;

/** Tree canopy layers, bottom to top; `lift` is the layer centre's height above the ground. */
export const TREE_CANOPY_LAYERS = [
  { lift: 50, radius: 38 },
  { lift: 76, radius: 30 },
  { lift: 98, radius: 21 },
] as const;

const CANOPY_FLATTENING = 0.78;

export function buildingWallHeight(floors: number): number {
  return BUILDING_SHAPE.groundFloorExtra + floors * BUILDING_SHAPE.floorHeight;
}

/** Corners of one hexagonal canopy layer, clockwise on screen from the lower right. */
export function canopyLayerCorners(centre: Vec2, radius: number): Vec2[] {
  return Array.from({ length: 6 }, (_, index) => {
    const angle = (Math.PI / 3) * index + Math.PI / 6;
    return {
      x: centre.x + Math.cos(angle) * radius,
      y: centre.y + Math.sin(angle) * radius * CANOPY_FLATTENING,
    };
  });
}

/** Screen outline of a solid that stands on `groundOutline` and rises `height` pixels. */
export function extrudedSilhouette(groundOutline: readonly Vec2[], height: number): ConvexPolygon {
  const top = groundOutline.map(({ x, y }) => ({ x, y: y - height }));
  return convexHull([...groundOutline, ...top]);
}

/** Screen outline of what stands on a tile centred at `world`, or undefined for flat tiles. */
export function tallSilhouette(cell: MapCell, world: Vec2): ConvexPolygon | undefined {
  const base = worldToScreen(world);
  if (cell.kind === 'building') {
    const { halfWidth, halfHeight } = BUILDING_SHAPE;
    const footprint = [
      { x: base.x, y: base.y - halfHeight },
      { x: base.x + halfWidth, y: base.y },
      { x: base.x, y: base.y + halfHeight },
      { x: base.x - halfWidth, y: base.y },
    ];
    return extrudedSilhouette(footprint, buildingWallHeight(cell.floors));
  }
  if (cell.kind === 'tree') {
    return convexHull(
      TREE_CANOPY_LAYERS.flatMap(({ lift, radius }) =>
        canopyLayerCorners({ x: base.x, y: base.y - lift }, radius),
      ),
    );
  }
  return undefined;
}
