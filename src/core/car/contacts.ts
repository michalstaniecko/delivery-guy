import { headingToVector, TILE_SIDE, worldToTile, worldToTileFloat, type Vec2 } from '../iso';
import { depthBehind, intersectPolygons, separationOf, type ConvexPolygon } from '../polygon';
import { add, carCorners, dot, scale, subtract, turnLeft, type CarPose } from './carBody';
import type { BodySpec } from './carSpec';
import type { CollisionWorld } from './types';

/** A spot where the car and solid ground overlap. */
export interface Contact {
  point: Vec2;
  /** Unit vector pointing out of the solid ground, toward the car. */
  normal: Vec2;
  /** How far the car must move along `normal` to clear the overlap. */
  depth: number;
}

/** Points this close to a face lie on it rather than press into it. */
const TOUCHING = 1e-6;
/** Tile edges run diagonally in world space, see `core/iso`. */
const COL_AXIS: Vec2 = { x: Math.SQRT1_2, y: Math.SQRT1_2 };
const ROW_AXIS: Vec2 = { x: -Math.SQRT1_2, y: Math.SQRT1_2 };
const TILE_FACES = [
  { dCol: 1, dRow: 0, normal: COL_AXIS },
  { dCol: -1, dRow: 0, normal: scale(COL_AXIS, -1) },
  { dCol: 0, dRow: 1, normal: ROW_AXIS },
  { dCol: 0, dRow: -1, normal: scale(ROW_AXIS, -1) },
];

/**
 * Everywhere the car overlaps something solid. For whole tiles these are its corners in them
 * and their corners in it, which lets a row of tiles act as one wall.
 */
export function findContacts(car: CarPose, spec: BodySpec, world: CollisionWorld): Contact[] {
  const carCornerContacts = carCorners(car, spec).flatMap((corner) =>
    contactsInsideTile(corner, car.position, world),
  );
  const reach = Math.hypot(spec.length, spec.width) / 2;
  const tileCornerContacts = solidCornersNear(car.position, reach, world)
    .map((corner) => contactInsideCar(corner, car, spec))
    .filter((contact) => contact !== undefined);
  const obstacleContacts = (world.obstaclesNear?.(car.position, reach) ?? [])
    .map((obstacle) => contactWithObstacle(obstacle, car, spec))
    .filter((contact) => contact !== undefined);
  return [...carCornerContacts, ...tileCornerContacts, ...obstacleContacts];
}

function contactWithObstacle(
  obstacle: ConvexPolygon,
  car: CarPose,
  spec: BodySpec,
): Contact | undefined {
  const outline = carCorners(car, spec);
  const { normal, depth, face } = separationOf(obstacle, outline);
  if (depth <= 0) return undefined;
  const pressed = intersectPolygons(obstacle, outline).filter(
    (point) => depthBehind(face, point) > TOUCHING,
  );
  return pressed.length === 0
    ? undefined
    : { point: pressurePoint(pressed, normal, car.position), normal, depth };
}

/**
 * Where a flat touch pushes the car as a whole: straight at its centre when the touch spans it,
 * else at the nearer end. One point for each end would leave a spin when they lie close together.
 */
function pressurePoint(touch: readonly Vec2[], normal: Vec2, carCentre: Vec2): Vec2 {
  const along = turnLeft(normal);
  const offsets = touch.map((point) => dot(subtract(point, carCentre), along));
  const start = Math.min(...offsets);
  const end = Math.max(...offsets);
  const nearest = Math.max(start, Math.min(end, 0));
  const startPoint = touch[offsets.indexOf(start)]!;
  return add(startPoint, scale(along, nearest - start));
}

/**
 * Pushes a point back through the faces that look toward the car. Faces shared with another
 * solid tile are skipped, so a row of tiles acts as one smooth wall. When every such face is
 * shared, the point went through both walls of an inner corner at once, so both push back.
 */
function contactsInsideTile(point: Vec2, carCentre: Vec2, world: CollisionWorld): Contact[] {
  const { col, row } = worldToTile(point);
  if (!world.isSolidTile(col, row)) return [];
  const exact = worldToTileFloat(point);
  const towardCar = subtract(carCentre, point);
  const faces = TILE_FACES.filter(({ normal }) => dot(normal, towardCar) > 0).map(
    ({ dCol, dRow, normal }) => ({
      isShared: world.isSolidTile(col + dCol, row + dRow),
      contact: {
        point,
        normal,
        depth: (0.5 - (exact.col - col) * dCol - (exact.row - row) * dRow) * TILE_SIDE,
      },
    }),
  );
  const exposed = shallowest(faces.filter((face) => !face.isShared).map((face) => face.contact));
  return exposed ? [exposed] : faces.map((face) => face.contact);
}

function contactInsideCar(
  point: Vec2,
  { position, heading }: CarPose,
  spec: BodySpec,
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
