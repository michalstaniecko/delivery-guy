import Phaser from 'phaser';
import type { MapEntry } from '../../core/map/mapCatalogue';
import { parseLevel, type Level, type LevelFile } from '../../core/map/level';
import { parseProps, type PropsFile } from '../../core/props/propCatalogue';
import { parseWorldElements, type WorldElementsFile } from '../../core/world/elements';
import { packImages } from '../../core/world/packImages';

const WORLD_URL = 'assets/world';
const ELEMENTS_KEY = 'world-elements';
const PROPS_KEY = 'world-props';
const CATALOGUE_KEY = 'map-catalogue';
const DEFAULT_MAP = 'zielona-dolina';
/** One texture with every world image, so that a whole street is drawn in a few GPU calls. */
export const WORLD_TEXTURE_KEY = 'world';
const WORLD_TEXTURE_MAX_WIDTH = 2048;
/** Stops an image from picking up the edge of its neighbour when the camera is zoomed. */
const WORLD_TEXTURE_GAP = 2;

const mapKey = (name: string) => `map-${name}`;

/** Map chosen in the page address, e.g. `?map=level1`. */
export function requestedMapName(): string {
  return new URLSearchParams(window.location.search).get('map') || DEFAULT_MAP;
}

/** Queues the map, the element catalogue and, once that is known, every image it lists. */
export function preloadWorld(scene: Phaser.Scene, mapName: string): void {
  const catalogueLoaded = `${Phaser.Loader.Events.FILE_KEY_COMPLETE}json-${ELEMENTS_KEY}`;
  if (!scene.textures.exists(WORLD_TEXTURE_KEY)) {
    scene.load.once(catalogueLoaded, () => preloadElementImages(scene));
  }
  scene.load.json(ELEMENTS_KEY, `${WORLD_URL}/elements.json`);
  scene.load.json(PROPS_KEY, `${WORLD_URL}/props.json`);
  scene.load.json(CATALOGUE_KEY, `${WORLD_URL}/maps.json`);
  scene.load.json(mapKey(mapName), `${WORLD_URL}/maps/${encodeURIComponent(mapName)}.json`);
}

export function createLevel(scene: Phaser.Scene, mapName: string): Level {
  const { legend } = parseWorldElements(readJson<WorldElementsFile>(scene, ELEMENTS_KEY));
  const catalogue = parseProps(readJson<PropsFile>(scene, PROPS_KEY));
  const level = parseLevel(readJson<LevelFile>(scene, mapKey(mapName)), legend, catalogue);
  if (!scene.textures.exists(WORLD_TEXTURE_KEY)) mergeElementImages(scene);
  return level;
}

/** Images are looked up as frames of the merged texture, by the same name as in the catalogue. */
function mergeElementImages(scene: Phaser.Scene): void {
  // An image that failed to load gets Phaser's missing-texture marker, which `get` falls back to.
  const sizes = listElementImages(scene).map((name) => {
    const { width, height } = scene.textures.get(name).get();
    return { name, width, height };
  });
  const sheet = packImages(sizes, WORLD_TEXTURE_MAX_WIDTH, WORLD_TEXTURE_GAP);
  const merged = scene.textures.createCanvas(WORLD_TEXTURE_KEY, sheet.width, sheet.height)!;
  for (const { name, x, y, width, height } of sheet.places) {
    merged.draw(x, y, scene.textures.get(name).getSourceImage() as HTMLImageElement, false);
    merged.add(name, 0, x, y, width, height);
    if (scene.textures.exists(name)) scene.textures.remove(name);
  }
  merged.refresh();
}

/** Maps the player can choose from; without the list, the opened map still works. */
export function listMaps(scene: Phaser.Scene): readonly MapEntry[] {
  const maps: readonly MapEntry[] | undefined = scene.cache.json.get(CATALOGUE_KEY);
  return maps ?? [];
}

function preloadElementImages(scene: Phaser.Scene): void {
  for (const image of listElementImages(scene)) {
    const url = `${WORLD_URL}/${image}`;
    if (image.endsWith('.svg')) scene.load.svg(image, url);
    else scene.load.image(image, url);
  }
}

function listElementImages(scene: Phaser.Scene): readonly string[] {
  try {
    return parseWorldElements(readJson<WorldElementsFile>(scene, ELEMENTS_KEY)).images;
  } catch {
    // Throwing here would stall the loader; createLevel parses the file again and reports it.
    return [];
  }
}

function readJson<Content>(scene: Phaser.Scene, key: string): Content {
  const content: Content | undefined = scene.cache.json.get(key);
  if (content === undefined) throw new Error(`World file '${key}' could not be loaded`);
  return content;
}
