import { TILE_WIDTH, type Vec2 } from '../iso';
import type { CityMap } from './cityMap';

export interface Segment {
  from: Vec2;
  to: Vec2;
}

/** World position of a point given in (fractional) tile coordinates. */
function tilePointToWorld(col: number, row: number): Vec2 {
  const half = TILE_WIDTH / 2;
  return { x: (col - row) * half, y: (col + row) * half };
}

type RoadDirection = 'cols' | 'rows';

/** The first of the two tiles across a road, with the way the road leads. */
interface RoadSection {
  col: number;
  row: number;
  direction: RoadDirection;
}

/** A painted stripe, given by its corners in world space. */
export type Stripe = readonly [Vec2, Vec2, Vec2, Vec2];

const STRIPES_PER_CROSSING = 10;
/** In tiles, as is all of what follows. */
const STRIPE_WIDTH = 0.105;
const STRIPE_LENGTH = 0.38;
/** Moves the crossing from the middle of its tile toward the junction. */
const SHIFT_TO_JUNCTION = 0.16;

/**
 * Tile edges that run down the middle of a two-tile-wide road, in world space. Junctions and
 * pedestrian crossings have none.
 */
export function roadCentreLines(map: CityMap): Segment[] {
  return roadSections(map)
    .filter((section) => sideOfJunction(map, section) === undefined)
    .map(({ col, row, direction }) =>
      direction === 'rows'
        ? {
            from: tilePointToWorld(col + 0.5, row - 0.5),
            to: tilePointToWorld(col + 0.5, row + 0.5),
          }
        : {
            from: tilePointToWorld(col - 0.5, row + 0.5),
            to: tilePointToWorld(col + 0.5, row + 0.5),
          },
    );
}

/** Stripes of the crossings on the last tiles before each junction. */
export function pedestrianCrossings(map: CityMap): Stripe[] {
  return roadSections(map).flatMap((section) => {
    const side = sideOfJunction(map, section);
    return side === undefined ? [] : crossingStripes(section, side);
  });
}

function crossingStripes({ col, row, direction }: RoadSection, side: -1 | 1): Stripe[] {
  const middle = side * SHIFT_TO_JUNCTION;
  const spacing = 2 / STRIPES_PER_CROSSING;
  return Array.from({ length: STRIPES_PER_CROSSING }, (_, i): Stripe => {
    const across = -0.5 + (i + 0.5) * spacing;
    const corner = (along: number, beside: number) => {
      const lengthwise = middle + along * (STRIPE_LENGTH / 2);
      const crosswise = across + beside * (STRIPE_WIDTH / 2);
      return direction === 'rows'
        ? tilePointToWorld(col + crosswise, row + lengthwise)
        : tilePointToWorld(col + lengthwise, row + crosswise);
    };
    return [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  });
}

/** Two road tiles side by side are a road when the tiles just beyond them, across it, are not. */
function roadSections(map: CityMap): RoadSection[] {
  const isRoad = (col: number, row: number) => map.isRoad(col, row);
  const sections: RoadSection[] = [];
  for (let row = 0; row < map.rows; row++) {
    for (let col = 0; col < map.cols; col++) {
      if (!isRoad(col, row)) continue;
      if (isRoad(col + 1, row) && !isRoad(col - 1, row) && !isRoad(col + 2, row)) {
        sections.push({ col, row, direction: 'rows' });
      }
      if (isRoad(col, row + 1) && !isRoad(col, row - 1) && !isRoad(col, row + 2)) {
        sections.push({ col, row, direction: 'cols' });
      }
    }
  }
  return sections;
}

/**
 * Which way along the road a junction follows right after this section, if any. The road goes on
 * in at least two directions from a junction, but only in one from a bend.
 */
function sideOfJunction(map: CityMap, { col, row, direction }: RoadSection): -1 | 1 | undefined {
  const isRoad = (along: number, across: number) =>
    direction === 'rows'
      ? map.isRoad(col + across, row + along)
      : map.isRoad(col + along, row + across);
  return ([-1, 1] as const).find((side) => {
    if (!isRoad(side, 0)) return false;
    const waysOut = [isRoad(side, -1), isRoad(side, 2), isRoad(side * 3, 0)];
    return waysOut.filter(Boolean).length >= 2 && (waysOut[0]! || waysOut[1]!);
  });
}
