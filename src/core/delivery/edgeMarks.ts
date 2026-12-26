import { SIMULATION } from '../car/simulation';
import { RoundedEdge } from '../hud/roundedEdge';
import type { Vec2 } from '../iso';
import type { ScreenRect } from '../screenRect';
import type { GuidedTarget } from './targets';

/** A stretch of the window's edge that shows the way to a target outside the window. */
export interface EdgeMark {
  id: string;
  isNearest: boolean;
  /** Middle of the stretch, as a distance along the edge. */
  at: number;
  middle: Vec2;
  /** Points along the stretch, close enough to one another to follow the round corners. */
  path: readonly Vec2[];
}

const CORNER_RADIUS = 22;
const PATH_STEP = 4;
/** The nearer the target, the longer its mark. */
const LENGTH = { near: 84, far: 30, nearMetres: 30, farMetres: 220 } as const;
const GAP = 14;
const SPREADING_PASSES = 60;

interface Stretch {
  target: GuidedTarget;
  /** Middle of the stretch, as a distance along the edge. */
  at: number;
  length: number;
}

/**
 * Marks where straight lines from the car to the targets leave `frame`, without overlaps.
 * Marks shown before go only the given fraction of the way from where they were, so that two
 * of them glide past each other when their order changes.
 */
export function layoutEdgeMarks(
  targets: readonly GuidedTarget[],
  car: Vec2,
  frame: ScreenRect,
  previous: readonly EdgeMark[] = [],
  fraction = 1,
): EdgeMark[] {
  const edge = new RoundedEdge(frame, CORNER_RADIUS);
  const stretches = targets.map((target) => ({
    target,
    at: edge.distanceNearest(exitPoint(car, target.position, frame)),
    length: markLength(target.distance),
  }));
  return spreadAlong(edge.length, stretches).map(({ target, at: aim, length }) => {
    const { id, isNearest } = target;
    const from = previous.find((mark) => mark.id === id)?.at ?? aim;
    const at = from + shortestWay(from, aim, edge.length) * fraction;
    const steps = Math.ceil(length / PATH_STEP);
    const path = Array.from({ length: steps + 1 }, (_, step) =>
      edge.pointAt(at + (step / steps - 0.5) * length),
    );
    return { id, isNearest, at, middle: edge.pointAt(at), path };
  });
}

/** Signed distance between two places on a closed edge. */
function shortestWay(from: number, to: number, edgeLength: number): number {
  const way = (to - from) % edgeLength;
  return way - Math.round(way / edgeLength) * edgeLength;
}

export function markLength(distance: number): number {
  const { near, far, nearMetres, farMetres } = LENGTH;
  const metres = distance / SIMULATION.pixelsPerMetre;
  const farness = Math.min(Math.max((metres - nearMetres) / (farMetres - nearMetres), 0), 1);
  return near + (far - near) * farness;
}

/** Where the way from a point, moved inside `frame` if needed, to one outside it crosses its edge. */
export function exitPoint(from: Vec2, to: Vec2, { x, y, width, height }: ScreenRect): Vec2 {
  const start = {
    x: Math.min(Math.max(from.x, x), x + width),
    y: Math.min(Math.max(from.y, y), y + height),
  };
  const dx = to.x - start.x;
  const dy = to.y - start.y;
  const share = Math.min(
    1,
    dx === 0 ? 1 : ((dx > 0 ? x + width : x) - start.x) / dx,
    dy === 0 ? 1 : ((dy > 0 ? y + height : y) - start.y) / dy,
  );
  return { x: start.x + dx * share, y: start.y + dy * share };
}

/** Pushes neighbours apart by equal parts, over and over, until none overlap. */
function spreadAlong(edgeLength: number, stretches: readonly Stretch[]): Stretch[] {
  const sorted = [...stretches].sort((a, b) => a.at - b.at);
  if (sorted.length < 2) return sorted;
  for (let pass = 0; pass < SPREADING_PASSES; pass++) {
    let hasMoved = false;
    sorted.forEach((stretch, index) => {
      const isLast = index === sorted.length - 1;
      const next = sorted[isLast ? 0 : index + 1]!;
      const space = next.at + (isLast ? edgeLength : 0) - stretch.at;
      const missing = (stretch.length + next.length) / 2 + GAP - space;
      if (missing <= 0.01) return;
      stretch.at -= missing / 2;
      next.at += missing / 2;
      hasMoved = true;
    });
    if (!hasMoved) break;
  }
  return sorted;
}
