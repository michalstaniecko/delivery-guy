import type { Vec2 } from './iso';

export interface WearStyle {
  /** Average number of flecks in every 100 square pixels. */
  density: number;
  /** Of the smallest and the largest fleck, in pixels. */
  size: readonly [min: number, max: number];
}

const FLECK_CORNERS = 5;

/**
 * Irregular flecks where paint has come off a convex shape. The same shape always wears in the same
 * way, so nothing flickers when it is drawn again. They may reach beyond its edges by their size.
 */
export function wornFlecks(shape: readonly Vec2[], { density, size }: WearStyle): Vec2[][] {
  const [origin, ...rest] = shape;
  if (!origin || rest.length < 2) return [];
  const random = randomFor(shape);
  const triangles = rest.slice(1).map((corner, i) => [origin, rest[i]!, corner] as const);
  return triangles.flatMap(([a, b, c]) => {
    const area = Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
    const count = Math.floor((area / 100) * density + random());
    return Array.from({ length: count }, () => {
      const [u, v] = foldIntoTriangle(random(), random());
      const middle = {
        x: a.x + (b.x - a.x) * u + (c.x - a.x) * v,
        y: a.y + (b.y - a.y) * u + (c.y - a.y) * v,
      };
      return fleck(middle, size[0] + (size[1] - size[0]) * random() ** 2, random);
    });
  });
}

function fleck(middle: Vec2, size: number, random: () => number): Vec2[] {
  return Array.from({ length: FLECK_CORNERS }, (_, i) => {
    const angle = ((i + random() * 0.7) / FLECK_CORNERS) * Math.PI * 2;
    const radius = (size / 2) * (0.5 + random() * 0.5);
    return { x: middle.x + Math.cos(angle) * radius, y: middle.y + Math.sin(angle) * radius };
  });
}

const foldIntoTriangle = (u: number, v: number) =>
  u + v > 1 ? ([1 - u, 1 - v] as const) : ([u, v] as const);

function randomFor(shape: readonly Vec2[]): () => number {
  let state = shape.reduce(
    (hash, { x, y }) => Math.imul(hash ^ Math.round(x * 8), 73856093) ^ Math.round(y * 8),
    0x9e3779b9,
  );
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}
