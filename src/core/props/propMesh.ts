import { SIMULATION } from '../car/simulation';

/** Point of a model: x ahead, y to the left, z up, in world pixels from the middle of its base. */
export type Vec3 = readonly [x: number, y: number, z: number];

/** One building block of a model in the catalogue, in metres. */
export interface PartEntry {
  /** Length, width and height. */
  box?: Vec3;
  /** Radius at the bottom, radius at the top, and height; a cone when one radius is 0. */
  cylinder?: Vec3;
  /** Number of flat sides of a cylinder. */
  sides?: number;
  /** Middle of the bottom of the part. */
  at?: Vec3;
  color: string;
  /** Second colour that a working lamp flashes in; a broken one stays in `color`. */
  blinkColor?: string;
}

export interface MeshFace {
  points: readonly Vec3[];
  normal: Vec3;
}

export interface MeshPart {
  /** Outer faces of a convex body. */
  faces: readonly MeshFace[];
  centre: Vec3;
  color: number;
  blinkColor: number | undefined;
}

const DEFAULT_SIDES = 12;

export function buildPart(id: string, part: PartEntry): MeshPart {
  const { at = [0, 0, 0], color, blinkColor } = part;
  const [bottom, top] = part.box
    ? boxRings(part.box)
    : cylinderRings(id, part.cylinder, part.sides);
  const place = ([x, y, z]: Vec3): Vec3 => [
    (x + at[0]) * SIMULATION.pixelsPerMetre,
    (y + at[1]) * SIMULATION.pixelsPerMetre,
    (z + at[2]) * SIMULATION.pixelsPerMetre,
  ];
  const placedBottom = bottom.map(place);
  const placedTop = top.map(place);
  const sides = placedBottom.map((from, i) => {
    const next = (i + 1) % placedBottom.length;
    return [from, placedBottom[next]!, placedTop[next]!, placedTop[i]!];
  });
  const faces = [placedTop, [...placedBottom].reverse(), ...sides].flatMap(toFace);
  return {
    faces,
    centre: middleOf([...placedBottom, ...placedTop]),
    color: parseColor(id, color),
    blinkColor: blinkColor === undefined ? undefined : parseColor(id, blinkColor),
  };
}

type Rings = readonly [bottom: Vec3[], top: Vec3[]];

function boxRings([length, width, height]: Vec3): Rings {
  const corners = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ] as const;
  const ringAt = (z: number) =>
    corners.map(([x, y]): Vec3 => [(x * length) / 2, (y * width) / 2, z]);
  return [ringAt(0), ringAt(height)];
}

function cylinderRings(id: string, cylinder: Vec3 | undefined, sides = DEFAULT_SIDES): Rings {
  if (!cylinder) throw new Error(`A part of street prop '${id}' needs a box or a cylinder`);
  const [bottomRadius, topRadius, height] = cylinder;
  const ringAt = (radius: number, z: number) =>
    Array.from({ length: sides }, (_, i): Vec3 => {
      const angle = ((i + 0.5) / sides) * Math.PI * 2;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius, z];
    });
  return [ringAt(bottomRadius, 0), ringAt(topRadius, height)];
}

/** Leaves out a face without an area, such as the tip of a cone. */
function toFace(corners: readonly Vec3[]): MeshFace[] {
  const points = corners.filter((point, i) => {
    const previous = corners.at(i - 1)!;
    return Math.hypot(...minus(point, previous)) > 1e-6;
  });
  if (points.length < 3) return [];
  const [ax, ay, az] = minus(points[1]!, points[0]!);
  const [bx, by, bz] = minus(points[2]!, points[1]!);
  const normal: Vec3 = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
  const length = Math.hypot(...normal);
  return [{ points, normal: [normal[0] / length, normal[1] / length, normal[2] / length] }];
}

function minus(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function middleOf(points: readonly Vec3[]): Vec3 {
  const sum = points.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
  return [sum[0] / points.length, sum[1] / points.length, sum[2] / points.length];
}

function parseColor(id: string, color: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(color)) {
    throw new Error(`Street prop '${id}' has '${color}' instead of a colour like '#c0392b'`);
  }
  return parseInt(color.slice(1), 16);
}
