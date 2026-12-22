import { headingToVector, TILE_WIDTH, worldToTile, worldToTileFloat, type Vec2 } from '../iso';
import { add, carCorners, dot, scale, subtract, turnLeft, type CarPose } from './carBody';
import type { CarSpec } from './carSpec';
import type { CollisionWorld } from './types';

/** A spot where the car and solid ground overlap. */
export interface Contact {
  point: Vec2;
  /** Unit vector pointing out of the solid ground, toward the car. */
  normal: Vec2;
  /** How far the car must move along `normal` to clear the overlap. */
  depth: number;
}

/** Tile edges run diagonally in world space, see `core/iso`. */
const TILE_SIDE = TILE_WIDTH * Math.SQRT1_2;
const COL_AXIS: Vec2 = { x: Math.SQRT1_2, y: Math.SQRT1_2 };
const ROW_AXIS: Vec2 = { x: -Math.SQRT1_2, y: Math.SQRT1_2 };
const TILE_FACES = [
  { dCol: 1, dRow: 0, normal: COL_AXIS },
  { dCol: -1, dRow: 0, normal: scale(COL_AXIS, -1) },
  { dCol: 0, dRow: 1, normal: ROW_AXIS },
  { dCol: 0, dRow: -1, normal: scale(ROW_AXIS, -1) },
];

/** Everywhere the car overlaps solid tiles: its corners in them, and their corners in it. */
export function findContacts(car: CarPose, spec: CarSpec, world: CollisionWorld): Contact[] {
  const carCornerContacts = carCorners(car, spec).map((corner) => contactInsideTile(corner, world));
  const tileCornerContacts = solidCornersNear(
    car.position,
    Math.hypot(spec.length, spec.width) / 2,
    world,
  ).map((corner) => contactInsideCar(corner, car, spec));
  return [...carCornerContacts, ...tileCornerContacts].filter((contact) => contact !== undefined);
}

/** Faces shared with another solid tile are skipped, so a row of tiles acts as one smooth wall. */
function contactInsideTile(point: Vec2, world: CollisionWorld): Contact | undefined {
  const { col, row } = worldToTile(point);
  if (!world.isSolidTile(col, row)) return undefined;
  const exact = worldToTileFloat(point);
  return shallowest(
    TILE_FACES.filter(({ dCol, dRow }) => !world.isSolidTile(col + dCol, row + dRow)).map(
      ({ dCol, dRow, normal }) => ({
        point,
        normal,
        depth: (0.5 - (exact.col - col) * dCol - (exact.row - row) * dRow) * TILE_SIDE,
      }),
    ),
  );
}

function contactInsideCar(
  point: Vec2,
  { position, heading }: CarPose,
  spec: CarSpec,
): Contact | undefined {
  const forward = headingToVector(heading);
  const left = turnLeft(forward);
  const offset = subtract(point, position);
  const sides = [
    { outward: forward, reach: spec.length / 2 },
    { outward: scale(forward, -1), reach: spec.length / 2 },
    { outward: left, reach: spec.width / 2 },
    { outward: scale(left, -1), reach: spec.width / 2 },
  ].map(({ outward, reach }) => ({
    point,
    normal: scale(outward, -1),
    depth: reach - dot(offset, outward),
  }));
  return sides.every(({ depth }) => depth > 0) ? shallowest(sides) : undefined;
}

function solidCornersNear(centre: Vec2, distance: number, world: CollisionWorld): Vec2[] {
  const { col, row } = worldToTileFloat(centre);
  const reach = distance / TILE_SIDE;
  const corners: Vec2[] = [];
  for (let c = Math.ceil(col - reach - 0.5); c + 0.5 <= col + reach; c++) {
    for (let r = Math.ceil(row - reach - 0.5); r + 0.5 <= row + reach; r++) {
      if (!sticksOut(c, r, world)) continue;
      corners.push(
        add(scale(COL_AXIS, (c + 0.5) * TILE_SIDE), scale(ROW_AXIS, (r + 0.5) * TILE_SIDE)),
      );
    }
  }
  return corners;
}

/**
 * Whether the point shared by the tile and its next col, next row and diagonal neighbours
 * is a protruding corner, rather than open ground or part of a straight or inner wall.
 */
function sticksOut(col: number, row: number, world: CollisionWorld): boolean {
  const here = world.isSolidTile(col, row);
  const nextCol = world.isSolidTile(col + 1, row);
  const nextRow = world.isSolidTile(col, row + 1);
  const diagonal = world.isSolidTile(col + 1, row + 1);
  const solidCount = [here, nextCol, nextRow, diagonal].filter(Boolean).length;
  return solidCount === 1 || (solidCount === 2 && here === diagonal);
}

function shallowest(contacts: Contact[]): Contact | undefined {
  return contacts.sort((a, b) => a.depth - b.depth)[0];
}
