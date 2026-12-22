import Phaser from 'phaser';
import type { MapEntry } from '../../core/map/mapCatalogue';
import { parseLevel, type Level, type LevelFile } from '../../core/map/level';
import { parseWorldElements, type WorldElementsFile } from '../../core/world/elements';

const WORLD_URL = 'assets/world';
const ELEMENTS_KEY = 'world-elements';
const CATALOGUE_KEY = 'map-catalogue';
const DEFAULT_MAP = 'zielona-dolina';

const mapKey = (name: string) => `map-${name}`;

/** Map chosen in the page address, e.g. `?map=level1`. */
export function requestedMapName(): string {
  return new URLSearchParams(window.location.search).get('map') || DEFAULT_MAP;
}

/** Queues the map, the element catalogue and, once that is known, every image it lists. */
export function preloadWorld(scene: Phaser.Scene, mapName: string): void {
  const catalogueLoaded = `${Phaser.Loader.Events.FILE_KEY_COMPLETE}json-${ELEMENTS_KEY}`;
  scene.load.once(catalogueLoaded, () => preloadElementImages(scene));
  scene.load.json(ELEMENTS_KEY, `${WORLD_URL}/elements.json`);
  scene.load.json(CATALOGUE_KEY, `${WORLD_URL}/maps.json`);
  scene.load.json(mapKey(mapName), `${WORLD_URL}/maps/${encodeURIComponent(mapName)}.json`);
}

export function createLevel(scene: Phaser.Scene, mapName: string): Level {
  const { legend } = parseWorldElements(readJson<WorldElementsFile>(scene, ELEMENTS_KEY));
  return parseLevel(readJson<LevelFile>(scene, mapKey(mapName)), legend);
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
