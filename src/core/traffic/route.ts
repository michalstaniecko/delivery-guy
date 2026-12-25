import type { Vec2 } from '../iso';
import type { Random } from './random';
import type { Lane, LaneNode, Turn } from './laneNetwork';
import { pointOnPath } from './lanePath';

/** Lanes to follow one after another; distances are measured from the start of the first one. */
export type Route = readonly Lane[];

const TURN_WEIGHTS: Readonly<Record<Turn, number>> = { straight: 3, right: 2, left: 2, back: 1 };

export function routeLength(route: Route): number {
  return route.reduce((total, { length }) => total + length, 0);
}

export function pointOnRoute(route: Route, distance: number): Vec2 {
  let left = distance;
  for (const [i, lane] of route.entries()) {
    if (left <= lane.length || i === route.length - 1) return pointOnPath(lane.path, left);
    left -= lane.length;
  }
  throw new Error('A route needs at least one lane');
}

/** Adds random turns until the route is at least `length` long. */
export function extendRoute(route: Route, length: number, random: Random): Route {
  let missing = length - routeLength(route);
  if (missing <= 0) return route;
  const extended = [...route];
  while (missing > 0) {
    const next = chooseExit(extended.at(-1)!.to, random);
    extended.push(next);
    missing -= next.length;
  }
  return extended;
}

export function chooseExit({ exits }: LaneNode, random: Random): Lane {
  const total = exits.reduce((sum, { turn }) => sum + TURN_WEIGHTS[turn], 0);
  let pick = random() * total;
  return exits.find(({ turn }) => (pick -= TURN_WEIGHTS[turn]) < 0) ?? exits.at(-1)!;
}
