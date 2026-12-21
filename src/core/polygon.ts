import type { Vec2 } from './iso';

/** Corner points of a convex polygon, in order around its outline. */
export type ConvexPolygon = readonly Vec2[];

export function convexHull(points: readonly Vec2[]): ConvexPolygon {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const halfHull = (ordered: readonly Vec2[]): Vec2[] => {
    const chain: Vec2[] = [];
    for (const point of ordered) {
      while (chain.length >= 2 && turn(chain.at(-2)!, chain.at(-1)!, point) <= 0) chain.pop();
      chain.push(point);
    }
    return chain.slice(0, -1);
  };
  return [...halfHull(sorted), ...halfHull(sorted.reverse())];
}

/** Whether two convex polygons overlap by more than `minDepth` in every direction. */
export function polygonsOverlap(a: ConvexPolygon, b: ConvexPolygon, minDepth = 0): boolean {
  return [...edgeNormals(a), ...edgeNormals(b)].every((axis) => {
    const spanA = projectOnto(axis, a);
    const spanB = projectOnto(axis, b);
    return Math.min(spanA.max, spanB.max) - Math.max(spanA.min, spanB.min) > minDepth;
  });
}

/** Cross product of a→b and a→c: its sign tells which way the path a, b, c bends. */
function turn(a: Vec2, b: Vec2, c: Vec2): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function edgeNormals(polygon: ConvexPolygon): Vec2[] {
  return polygon.map((from, i) => {
    const to = polygon[(i + 1) % polygon.length]!;
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    return { x: (to.y - from.y) / length, y: (from.x - to.x) / length };
  });
}

function projectOnto(axis: Vec2, polygon: ConvexPolygon): { min: number; max: number } {
  const distances = polygon.map((point) => point.x * axis.x + point.y * axis.y);
  return { min: Math.min(...distances), max: Math.max(...distances) };
}
