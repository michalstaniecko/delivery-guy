import { screenToWorld, worldToTileFloat, type TileCoord, type Vec2 } from '../iso';
import { convexHull, type ConvexPolygon } from '../polygon';

/** Shape of `public/assets/world/elements.json`; elements are listed as group → id → element. */
export interface WorldElementsFile {
  /** Where the images are, ending with a slash; the world folder itself when left out. */
  folder?: string;
  groundSheet: GroundSheet;
  ground: Groups<GroundEntry>;
  objects: Groups<ObjectEntry>;
  symbols: Readonly<Record<string, { ground: string; object?: string }>>;
}

/**
 * Shape of `public/assets/world/climates/<climate>/elements.json`: another look for the same
 * elements. What a car can drive on or crash into is the same in every climate.
 */
export interface ClimateElementsFile {
  groundSheet: GroundSheet;
  objects: Groups<ObjectLook>;
}

type Groups<Entry> = Readonly<Record<string, Readonly<Record<string, Entry>>>>;

/** One image with the ground drawn around every possible corner between four tiles. */
export interface GroundSheet {
  /** File name in `public/assets/world`. */
  image: string;
  frameWidth: number;
  frameHeight: number;
  /** Pixels of the image for each pixel of the world. */
  pixelRatio: number;
  /** Ids of ground elements, in the order that numbers the frames. */
  surfaces: readonly string[];
  /** Frames for a corner inside a single surface, one of which is picked for each corner. */
  plainFrames: Readonly<Record<string, readonly number[]>>;
}

interface GroundEntry {
  solid: boolean;
  /** Fastest a car can go on this ground; left out when nothing slows it. */
  speedLimitKmh?: number;
}

/** How an object looks; the images of a climate have measurements of their own. */
interface ObjectLook {
  /** File names inside the group's folder; each tile gets one of them. */
  images: readonly string[];
  /** Pixels of the images for each pixel of the world, which all positions below are given in. */
  pixelRatio?: number;
  /** Point of the image, from its top left, that stands on the centre of the tile. */
  anchor: Pixel;
  /** What is in shade on the ground, painted with full strength; the game makes it see-through. */
  shadow?: { image: string; anchor: Pixel };
  /** Points around the object on screen, relative to the anchor. */
  outline: readonly Pixel[];
}

interface ObjectEntry extends GroundEntry, ObjectLook {
  /**
   * Points around the part that stands on the ground, relative to the anchor, e.g. just the
   * trunk of a tree. Left out when a solid object fills its whole tile.
   */
  footprint?: readonly Pixel[];
}

type Pixel = readonly [x: number, y: number];

/** What covers a tile's surface, e.g. grass or road. */
export interface GroundElement {
  id: string;
  group: string;
  solid: boolean;
  speedLimitKmh?: number;
}

/** Something that rises above a tile, e.g. a tree or a building. */
export interface ObjectElement extends GroundElement {
  /** Paths relative to `public/assets/world`, which are also the texture keys. */
  images: readonly string[];
  pixelRatio: number;
  anchor: Vec2;
  shadow?: { image: string; anchor: Vec2 };
  outline: ConvexPolygon;
  /** Solid area on the ground in world space, relative to the tile's centre; else the whole tile. */
  footprint?: ConvexPolygon;
}

/** One tile of a map: its ground and, optionally, what stands on it. */
export interface MapCell {
  ground: GroundElement;
  object?: ObjectElement;
}

/** Maps each character of a map layout to the cell it stands for. */
export type MapLegend = Readonly<Record<string, MapCell>>;

export interface WorldElements {
  groundSheet: GroundSheet;
  /** Every image of an object or its shadow. */
  images: readonly string[];
  legend: MapLegend;
}

export function inClimate(
  base: WorldElementsFile,
  climate: string,
  { groundSheet, objects }: ClimateElementsFile,
): WorldElementsFile {
  const dress = (group: string, entries: Readonly<Record<string, ObjectEntry>>) =>
    Object.entries(entries).map(([id, { solid, footprint }]) => {
      const look = objects[group]?.[id];
      if (!look) throw new Error(`Climate '${climate}' has no images of world element '${id}'`);
      return [id, { ...look, solid, ...(footprint && { footprint }) }] as const;
    });
  return {
    ...base,
    folder: `climates/${climate}/`,
    groundSheet,
    objects: Object.fromEntries(
      Object.entries(base.objects).map(([group, entries]) => [
        group,
        Object.fromEntries(dress(group, entries)),
      ]),
    ),
  };
}

export function parseWorldElements(file: WorldElementsFile): WorldElements {
  const { folder = '' } = file;
  const ground = indexById(file.ground, toGroundElement);
  const objects = indexById(file.objects, (id, group, entry): ObjectElement => {
    const { images, pixelRatio = 1, anchor, outline, shadow, footprint } = entry;
    if (images.length === 0) throw new Error(`World element '${id}' has no images`);
    return {
      ...toGroundElement(id, group, entry),
      images: images.map((image) => `${folder}${group}/${image}`),
      pixelRatio,
      anchor: toPoint(anchor),
      ...(shadow && {
        shadow: { image: `${folder}${group}/${shadow.image}`, anchor: toPoint(shadow.anchor) },
      }),
      outline: convexHull(outline.map(toPoint)),
      ...(footprint && { footprint: toFootprint(id, entry.solid, footprint) }),
    };
  });
  for (const id of ground.keys()) assertIsDrawn(id, file.groundSheet);
  const legend = Object.entries(file.symbols).map(([symbol, cell]) => {
    if ([...symbol].length !== 1) throw new Error(`Map symbol '${symbol}' must be one character`);
    return [symbol, toCell(symbol, cell, ground, objects)] as const;
  });
  return {
    groundSheet: { ...file.groundSheet, image: folder + file.groundSheet.image },
    images: [...objects.values()].flatMap(({ images, shadow }) =>
      shadow ? [...images, shadow.image] : images,
    ),
    legend: Object.fromEntries(legend),
  };
}

/** Stable pseudo-random choice, so a tile looks the same on every run. */
export function pickVariant<Variant>(
  variants: readonly Variant[],
  seedA: number,
  seedB: number,
): Variant {
  let hash = Math.imul(seedA + 1, 73856093) ^ Math.imul(seedB + 1, 19349663);
  // Without mixing, a few variants would form diagonal stripes across the map.
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  hash = (hash ^ (hash >>> 13)) >>> 0;
  return variants[hash % variants.length]!;
}

function assertIsDrawn(id: string, { surfaces, plainFrames }: GroundSheet): void {
  if (!surfaces.includes(id) || !plainFrames[id]?.length) {
    throw new Error(`The ground sheet does not show world element '${id}'`);
  }
}

function toGroundElement(id: string, group: string, entry: GroundEntry): GroundElement {
  const { solid, speedLimitKmh } = entry;
  return { id, group, solid, ...(speedLimitKmh !== undefined && { speedLimitKmh }) };
}

function toPoint([x, y]: Pixel): Vec2 {
  return { x, y };
}

function toFootprint(id: string, solid: boolean, pixels: readonly Pixel[]): ConvexPolygon {
  if (!solid) throw new Error(`World element '${id}' has a footprint but is not solid`);
  const footprint = convexHull(pixels.map(toPoint).map(screenToWorld));
  if (footprint.length < 3) {
    throw new Error(`The footprint of world element '${id}' needs at least 3 corners`);
  }
  const isOnTile = ({ col, row }: TileCoord) => Math.max(Math.abs(col), Math.abs(row)) <= 0.5;
  if (!footprint.map(worldToTileFloat).every(isOnTile)) {
    throw new Error(`The footprint of world element '${id}' reaches beyond its tile`);
  }
  return footprint;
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
