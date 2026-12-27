import type { BodySpec } from '../car/carSpec';
import { SIMULATION } from '../car/simulation';
import { gridHeading, type GridDirection, type Vec2 } from '../iso';
import { buildPart, type MeshPart, type PartEntry } from './propMesh';

/** Shape of `public/assets/world/props.json`. */
export interface PropsFile {
  props: Readonly<Record<string, PropEntry>>;
  /** Groups of props that are placed together on one tile. */
  sets: Readonly<Record<string, readonly SetMemberEntry[]>>;
  /** What each character of a map's `street` layer stands for: a prop or a set. */
  symbols: Readonly<Record<string, string>>;
}

interface PropEntry {
  /** In kilograms. */
  mass: number;
  /** Length and width in metres of the area it stands on. */
  base: readonly [length: number, width: number];
  /** Tips over in any direction rather than over one of its four sides. */
  round?: boolean;
  /** Impulse in kg·m/s that tears it off the ground; left out for what stands loose. */
  breakaway?: number;
  /** What happens where it was torn off. */
  leak?: 'water';
  parts: readonly PartEntry[];
}

interface SetMemberEntry {
  prop: string;
  /** Tiles from the middle of the tile, along the columns and rows. */
  at: readonly [col: number, row: number];
  facing?: GridDirection;
}

/** A kind of street furniture that can be knocked over. Units: kilograms, world pixels, seconds. */
export interface PropKind {
  id: string;
  mass: number;
  length: number;
  width: number;
  height: number;
  isRound: boolean;
  /** Zero for what stands loose. */
  breakawayImpulse: number;
  leaksWater: boolean;
  parts: readonly MeshPart[];
}

export interface SetMember {
  kind: PropKind;
  offset: Vec2;
  facing: number;
}

/** What a character in a map stands for. */
export type StreetSymbol =
  { type: 'single'; kind: PropKind } | { type: 'set'; members: readonly SetMember[] };

export interface PropCatalogue {
  kinds: readonly PropKind[];
  symbols: ReadonlyMap<string, StreetSymbol>;
}

export const DEFAULT_FACING: GridDirection = '+row';

/** Stands for a tile without any props in the `street` layer. */
export const EMPTY_SYMBOL = ' ';

export function parseProps(file: PropsFile): PropCatalogue {
  const kinds = new Map(Object.entries(file.props).map(([id, entry]) => [id, toKind(id, entry)]));
  const sets = new Map(
    Object.entries(file.sets).map(([id, members]) => {
      if (kinds.has(id)) throw new Error(`'${id}' is both a street prop and a set`);
      return [id, members.map((member) => toMember(id, member, kinds))];
    }),
  );
  const symbols = Object.entries(file.symbols).map(([symbol, id]) => {
    if ([...symbol].length !== 1 || symbol === EMPTY_SYMBOL) {
      throw new Error(`Street symbol '${symbol}' must be one character other than a space`);
    }
    return [symbol, toSymbol(symbol, id, kinds, sets)] as const;
  });
  return { kinds: [...kinds.values()], symbols: new Map(symbols) };
}

/**
 * How many times heavier props feel to whatever hits them. Cars in the game accelerate several
 * times harder than real ones, so they would win back a realistic loss of speed before anybody
 * noticed it.
 */
const FELT_MASS = 4;

/** How a prop behaves as a rigid body while it covers `length` × `width` of the ground. */
export function bodySpecOf({ mass }: PropKind, length: number, width: number): BodySpec {
  return {
    mass: mass * FELT_MASS,
    length,
    width,
    rotationalInertia: 1,
    collisionBounce: 0.3,
    wallFriction: 0.4,
  };
}

function toKind(id: string, entry: PropEntry): PropKind {
  const { mass, base, round = false, breakaway = 0, leak } = entry;
  if (!(mass > 0)) throw new Error(`Street prop '${id}' needs a mass above 0`);
  if (!base.every((side) => side > 0)) throw new Error(`Street prop '${id}' needs a base`);
  if (entry.parts.length === 0) throw new Error(`Street prop '${id}' has no parts`);
  const parts = entry.parts.map((part) => buildPart(id, part));
  const [length, width] = base;
  return {
    id,
    mass,
    length: length * SIMULATION.pixelsPerMetre,
    width: width * SIMULATION.pixelsPerMetre,
    height: Math.max(
      ...parts.flatMap(({ faces }) => faces.flatMap(({ points }) => points.map(([, , z]) => z))),
    ),
    isRound: round,
    breakawayImpulse: breakaway * SIMULATION.pixelsPerMetre,
    leaksWater: leak === 'water',
    parts,
  };
}

function toMember(
  setId: string,
  { prop, at: [x, y], facing = DEFAULT_FACING }: SetMemberEntry,
  kinds: ReadonlyMap<string, PropKind>,
): SetMember {
  const kind = kinds.get(prop);
  if (!kind) throw new Error(`Street set '${setId}' uses unknown prop '${prop}'`);
  if (Math.max(Math.abs(x), Math.abs(y)) > 0.5) {
    throw new Error(`Street set '${setId}' reaches beyond its tile`);
  }
  return { kind, offset: { x, y }, facing: gridHeading(facing) };
}

function toSymbol(
  symbol: string,
  id: string,
  kinds: ReadonlyMap<string, PropKind>,
  sets: ReadonlyMap<string, readonly SetMember[]>,
): StreetSymbol {
  const kind = kinds.get(id);
  if (kind) return { type: 'single', kind };
  const members = sets.get(id);
  if (members) return { type: 'set', members };
  throw new Error(`Street symbol '${symbol}' uses unknown prop or set '${id}'`);
}
