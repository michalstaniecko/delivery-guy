import { SIMULATION } from '../car/simulation';
import { fitBetween, type Room } from '../hud/fitBetween';
import { RoundedEdge } from '../hud/roundedEdge';
import { spreadAlong } from '../hud/spreadAlong';
import type { Vec2 } from '../iso';
import { rectContains, type ScreenRect } from '../screenRect';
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
  /** Middle of the name that runs along the mark, on its inner side. */
  name: Vec2 & {
    /** Radians, clockwise; never upside down. */
    angle: number;
  };
}

/** What stands beside the edge, where names have to keep clear of it. */
export interface EdgeNames {
  /** Length of each target's name. */
  widths: ReadonlyMap<string, number>;
  obstacles: readonly ScreenRect[];
}

/** From the middle of a mark to the middle of its name, and to the far side of the name. */
const NAME_DEPTH = { middle: 17, far: 26 } as const;
const ROOM_STEP = 8;
/** Shorter than any name. */
const MIN_ROOM = 40;

const CORNER_RADIUS = 22;
const PATH_STEP = 4;
/** The nearer the target, the longer its mark. */
const LENGTH = { near: 120, far: 16, nearMetres: 30, farMetres: 300 } as const;
const GAP = 14;
const FAR_BEYOND = 1000;

/**
 * Marks where straight lines from the car to the targets leave `frame`, without overlaps.
 * Marks with names keep to the straight sides, clear of the obstacles there.
 * Marks shown before go only the given fraction of the way from where they were, so that two
 * of them glide past each other when their order changes.
 */
export function layoutEdgeMarks(
  targets: readonly GuidedTarget[],
  car: Vec2,
  frame: ScreenRect,
  previous: readonly EdgeMark[] = [],
  fraction = 1,
  names?: EdgeNames,
): EdgeMark[] {
  const edge = new RoundedEdge(frame, CORNER_RADIUS);
  const stretches = targets.map((target) => ({
    target,
    at: edge.distanceNearest(exitPoint(car, farBeyond(car, target.position), frame)),
    length: Math.max(markLength(target.distance), names?.widths.get(target.id) ?? 0),
  }));
  const placed = names
    ? fitBetween(edge.length, stretches, roomsAlong(edge, names.obstacles), GAP)
    : spreadAlong(edge.length, stretches, GAP);
  return placed.map(({ target, at: aim }) => {
    const { id, isNearest } = target;
    const length = markLength(target.distance);
    const from = previous.find((mark) => mark.id === id)?.at ?? aim;
    const at = from + shortestWay(from, aim, edge.length) * fraction;
    const steps = Math.ceil(length / PATH_STEP);
    const path = Array.from({ length: steps + 1 }, (_, step) =>
      edge.pointAt(at + (step / steps - 0.5) * length),
    );
    const name = { ...inwardFrom(edge, at, NAME_DEPTH.middle), angle: readableAngle(edge, at) };
    return { id, isNearest, at, middle: edge.pointAt(at), path, name };
  });
}

/** Parts of the straight sides where a name covers no obstacle. */
function roomsAlong(edge: RoundedEdge, obstacles: readonly ScreenRect[]): Room[] {
  const isFree = (at: number) =>
    [0, NAME_DEPTH.middle, NAME_DEPTH.far].every((depth) => {
      const { x, y } = inwardFrom(edge, at, depth);
      return !obstacles.some((obstacle) => rectContains(obstacle, x, y));
    });
  const rooms: Room[] = [];
  for (const { start, end } of edge.straights) {
    let room: Room | undefined;
    for (let at = start; at <= end; at += ROOM_STEP) {
      if (!isFree(at)) room = undefined;
      else if (room) room.end = at;
      else rooms.push((room = { start: at, end: at }));
    }
  }
  return rooms.filter(({ start, end }) => end - start >= MIN_ROOM);
}

function inwardFrom(edge: RoundedEdge, at: number, depth: number): Vec2 {
  const { x, y } = edge.pointAt(at);
  const outward = edge.outwardAt(at);
  return { x: x - Math.cos(outward) * depth, y: y - Math.sin(outward) * depth };
}

/** Along the edge, with the letters' tops outwards except at the bottom of the window. */
function readableAngle(edge: RoundedEdge, at: number): number {
  const angle = edge.outwardAt(at) + Math.PI / 2;
  const isUpsideDown = Math.cos(angle) < -0.01;
  // The left side comes last, at three quarters of a turn.
  return isUpsideDown ? angle - Math.PI : Math.atan2(Math.sin(angle), Math.cos(angle));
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

/** The same way but surely out of the window, as a target under the buttons is still inside it. */
function farBeyond(from: Vec2, { x, y }: Vec2): Vec2 {
  return { x: from.x + (x - from.x) * FAR_BEYOND, y: from.y + (y - from.y) * FAR_BEYOND };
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
