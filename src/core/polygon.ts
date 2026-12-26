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

/** Whether the point lies strictly inside the polygon. */
export function polygonContains(polygon: ConvexPolygon, point: Vec2): boolean {
  return facesOf(polygon).every((face) => depthBehind(face, point) > 0);
}

export function movePolygon(polygon: ConvexPolygon, by: Vec2): ConvexPolygon {
  return polygon.map(({ x, y }) => ({ x: x + by.x, y: y + by.y }));
}

/** One side of a polygon: the line at `offset` from the origin along `normal`, which points out. */
export interface Face {
  normal: Vec2;
  offset: number;
}

export function facesOf(polygon: ConvexPolygon): Face[] {
  return edgeNormals(polygon).map((normal, i) => {
    const offset = distanceAlong(normal, polygon[i]!);
    const { min, max } = projectOnto(normal, polygon);
    const pointsOut = max - offset < offset - min;
    return pointsOut
      ? { normal, offset }
      : { normal: { x: -normal.x, y: -normal.y }, offset: -offset };
  });
}

/** How far the point lies behind the face; negative in front of it. */
export function depthBehind({ normal, offset }: Face, point: Vec2): number {
  return offset - distanceAlong(normal, point);
}

/** The shortest way to move `b` clear of `a`. */
export interface Separation {
  /** Unit vector from `a` toward `b`. */
  normal: Vec2;
  /** How far `b` must move along `normal`; negative when there is a gap already. */
  depth: number;
  /** The side, of either polygon, that the other one is behind or in front of. */
  face: Face;
}

export function separationOf(a: ConvexPolygon, b: ConvexPolygon): Separation {
  return shallowest(separationsOf(a, b));
}

/**
 * The way `b` came into `a`, given its velocity relative to `a`. The shortest way out misleads
 * for something small and fast, which may be nearer to the far side after a single step.
 * Overlaps that would have taken longer than `maxSeconds` to build up are not from this motion.
 */
export function entrySeparation(
  a: ConvexPolygon,
  b: ConvexPolygon,
  velocity: Vec2,
  maxSeconds: number,
): Separation {
  const separations = separationsOf(a, b);
  const least = shallowest(separations);
  if (least.depth <= 0) return least;
  const secondsSinceEntry = ({ normal, depth }: Separation) => {
    const closing = -distanceAlong(normal, velocity);
    return closing > 0 ? depth / closing : Infinity;
  };
  const latest = separations.reduce((a, b) =>
    secondsSinceEntry(b) < secondsSinceEntry(a) ? b : a,
  );
  return secondsSinceEntry(latest) <= maxSeconds ? latest : least;
}

function shallowest(separations: readonly Separation[]): Separation {
  return separations.reduce((least, next) => (next.depth < least.depth ? next : least));
}

function separationsOf(a: ConvexPolygon, b: ConvexPolygon): Separation[] {
  const depthOf = (face: Face, other: ConvexPolygon) =>
    Math.max(...other.map((point) => depthBehind(face, point)));
  return [
    ...facesOf(a).map((face) => ({ normal: face.normal, depth: depthOf(face, b), face })),
    ...facesOf(b).map((face) => ({
      normal: { x: -face.normal.x, y: -face.normal.y },
      depth: depthOf(face, a),
      face,
    })),
  ];
}

/** Corners of the area two convex polygons share; empty when they do not overlap. */
export function intersectPolygons(a: ConvexPolygon, b: ConvexPolygon): ConvexPolygon {
  return facesOf(b).reduce(clipBehind, a);
}

function clipBehind(polygon: ConvexPolygon, face: Face): ConvexPolygon {
  return polygon.flatMap((from, i) => {
    const to = polygon[(i + 1) % polygon.length]!;
    const fromDepth = depthBehind(face, from);
    const toDepth = depthBehind(face, to);
    const kept = fromDepth >= 0 ? [from] : [];
    if (fromDepth * toDepth >= 0) return kept;
    const crossing = fromDepth / (fromDepth - toDepth);
    return [
      ...kept,
      { x: from.x + (to.x - from.x) * crossing, y: from.y + (to.y - from.y) * crossing },
    ];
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
  const distances = polygon.map((point) => distanceAlong(axis, point));
  return { min: Math.min(...distances), max: Math.max(...distances) };
}

function distanceAlong(axis: Vec2, point: Vec2): number {
  return point.x * axis.x + point.y * axis.y;
}
