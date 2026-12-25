import { add, scale, turnLeft } from '../car/carBody';
import { headingToVector, type Vec2 } from '../iso';

/** A line or, when `turn` is not 0, part of a circle: `turn` is the heading change along it. */
export interface PathPiece {
  from: Vec2;
  heading: number;
  length: number;
  turn: number;
}

export type Path = readonly PathPiece[];

export function pathLength(path: Path): number {
  return path.reduce((total, { length }) => total + length, 0);
}

/** A position before the start or past the end lies on the line that continues the path there. */
export function pointOnPath(path: Path, distance: number): Vec2 {
  let left = distance;
  for (const [i, piece] of path.entries()) {
    if (left <= piece.length || i === path.length - 1) return pointOnPiece(piece, left);
    left -= piece.length;
  }
  throw new Error('A path needs at least one piece');
}

export function pathEnd(path: Path): { from: Vec2; heading: number } {
  const last = path.at(-1)!;
  return { from: pointOnPiece(last, last.length), heading: last.heading + last.turn };
}

export function line(from: Vec2, heading: number, length: number): PathPiece {
  return { from, heading, length, turn: 0 };
}

export function arc(from: Vec2, heading: number, radius: number, turn: number): PathPiece {
  return { from, heading, length: radius * Math.abs(turn), turn };
}

function pointOnPiece({ from, heading, length, turn }: PathPiece, distance: number): Vec2 {
  if (turn === 0 || distance <= 0) return add(from, scale(headingToVector(heading), distance));
  if (distance > length) {
    const end = pointOnPiece({ from, heading, length, turn }, length);
    return add(end, scale(headingToVector(heading + turn), distance - length));
  }
  const toCentre = length / turn;
  const centre = add(from, scale(turnLeft(headingToVector(heading)), toCentre));
  const headingThere = heading + distance / toCentre;
  return add(centre, scale(turnLeft(headingToVector(headingThere)), -toCentre));
}
