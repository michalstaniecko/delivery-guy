import type { Vec2 } from '../iso';
import { convexHull, type ConvexPolygon } from '../polygon';

/** Shape of `public/assets/world/elements.json`; elements are listed as group → id → element. */
export interface WorldElementsFile {
  ground: Groups<GroundEntry>;
  objects: Groups<ObjectEntry>;
  symbols: Readonly<Record<string, { ground: string; object?: string }>>;
}

type Groups<Entry> = Readonly<Record<string, Readonly<Record<string, Entry>>>>;

interface GroundEntry {
  /** File names inside the group's folder; each tile gets one of them. */
  images: readonly string[];
  solid: boolean;
  /** Fastest a car can go on this ground; left out when nothing slows it. */
  speedLimitKmh?: number;
}

interface ObjectEntry extends GroundEntry {
  /** Pixel of the image, from its top left, that stands on the centre of the tile. */
  anchor: readonly [number, number];
  /** Points around the object on screen, relative to the anchor. */
  outline: readonly (readonly [number, number])[];
}

/** What covers a tile's surface, e.g. grass or road. */
export interface GroundElement {
  id: string;
  group: string;
  /** Paths relative to `public/assets/world`, which are also the texture keys. */
  images: readonly string[];
  solid: boolean;
  speedLimitKmh?: number;
}

/** Something that rises above a tile, e.g. a tree or a building. */
export interface ObjectElement extends GroundElement {
  anchor: Vec2;
  outline: ConvexPolygon;
}

/** One tile of a map: its ground and, optionally, what stands on it. */
export interface MapCell {
  ground: GroundElement;
  object?: ObjectElement;
}

/** Maps each character of a map layout to the cell it stands for. */
export type MapLegend = Readonly<Record<string, MapCell>>;

export interface WorldElements {
  images: readonly string[];
  legend: MapLegend;
}

export function parseWorldElements(file: WorldElementsFile): WorldElements {
  const ground = indexById(file.ground, toGroundElement);
  const objects = indexById(file.objects, (id, group, entry): ObjectElement => {
    const [x, y] = entry.anchor;
    return {
      ...toGroundElement(id, group, entry),
      anchor: { x, y },
      outline: convexHull(entry.outline.map(([px, py]) => ({ x: px, y: py }))),
    };
  });
  const legend = Object.entries(file.symbols).map(([symbol, cell]) => {
    if ([...symbol].length !== 1) throw new Error(`Map symbol '${symbol}' must be one character`);
    return [symbol, toCell(symbol, cell, ground, objects)] as const;
  });
  return {
    images: [...ground.values(), ...objects.values()].flatMap(({ images }) => images),
    legend: Object.fromEntries(legend),
  };
}

/** Stable pseudo-random choice of an image, so a tile looks the same on every run. */
export function pickImage({ images }: GroundElement, seedA: number, seedB: number): string {
  const hash = (Math.imul(seedA + 1, 73856093) ^ Math.imul(seedB + 1, 19349663)) >>> 0;
  return images[hash % images.length]!;
}

function toGroundElement(id: string, group: string, entry: GroundEntry): GroundElement {
  if (entry.images.length === 0) throw new Error(`World element '${id}' has no images`);
  const images = entry.images.map((file) => `${group}/${file}`);
  const { solid, speedLimitKmh } = entry;
  return { id, group, images, solid, ...(speedLimitKmh !== undefined && { speedLimitKmh }) };
}

function toCell(
  symbol: string,
  cell: { ground: string; object?: string },
  ground: ReadonlyMap<string, GroundElement>,
  objects: ReadonlyMap<string, ObjectElement>,
): MapCell {
  const find = <Element>(elements: ReadonlyMap<string, Element>, id: string): Element => {
    const element = elements.get(id);
    if (!element) throw new Error(`Map symbol '${symbol}' uses unknown world element '${id}'`);
    return element;
  };
  const surface = find(ground, cell.ground);
  return cell.object === undefined
    ? { ground: surface }
    : { ground: surface, object: find(objects, cell.object) };
}

function indexById<Entry, Element>(
  groups: Groups<Entry>,
  toElement: (id: string, group: string, entry: Entry) => Element,
): Map<string, Element> {
  const byId = new Map<string, Element>();
  for (const [group, entries] of Object.entries(groups)) {
    for (const [id, entry] of Object.entries(entries)) {
      if (byId.has(id)) throw new Error(`World element '${id}' is defined twice`);
      byId.set(id, toElement(id, group, entry));
    }
  }
  return byId;
}
