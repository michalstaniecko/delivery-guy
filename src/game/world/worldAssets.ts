import Phaser from 'phaser';
import type { MapEntry } from '../../core/map/mapCatalogue';
import { parseLevel, type Level, type LevelFile } from '../../core/map/level';
import { parseProps, type PropsFile } from '../../core/props/propCatalogue';
import {
  inClimate,
  parseWorldElements,
  type ClimateElementsFile,
  type GroundSheet,
  type WorldElements,
  type WorldElementsFile,
} from '../../core/world/elements';
import { packImages } from '../../core/world/packImages';
import { translateMap, translatePlaces } from '../../i18n/world';

const WORLD_URL = 'assets/world';
const ELEMENTS_KEY = 'world-elements';
const PROPS_KEY = 'world-props';
const CATALOGUE_KEY = 'map-catalogue';
/** Where the registry keeps the climate whose images are loaded; empty for the green one. */
const DRAWN_CLIMATE = 'drawn-climate';
export const DEFAULT_MAP = 'zielona-dolina';
export const GROUND_TEXTURE_KEY = 'ground';
/** One texture with every image of an object, so that a whole street is drawn in a few GPU calls. */
export const WORLD_TEXTURE_KEY = 'world';
const WORLD_TEXTURE_MAX_WIDTH = 4096;
/** Stops an image from picking up the edge of its neighbour when the camera is zoomed. */
const WORLD_TEXTURE_GAP = 2;

const mapKey = (name: string) => `map-${name}`;
const climateKey = (climate: string) => `climate-${climate}`;

/** Map chosen in the page address, e.g. `?map=level1`; it is played outside the campaign. */
export function mapNameInAddress(): string | undefined {
  return new URLSearchParams(window.location.search).get('map') || undefined;
}

/**
 * Queues the map, the element catalogue and, once these tell what the city looks like, every
 * image of its climate.
 */
export function preloadWorld(scene: Phaser.Scene, mapName: string): void {
  scene.load.json(ELEMENTS_KEY, `${WORLD_URL}/elements.json`);
  scene.load.json(PROPS_KEY, `${WORLD_URL}/props.json`);
  scene.load.json(CATALOGUE_KEY, `${WORLD_URL}/maps.json`);
  scene.load.json(mapKey(mapName), `${WORLD_URL}/maps/${encodeURIComponent(mapName)}.json`);
  const { FILE_COMPLETE } = Phaser.Loader.Events;
  const queueLook = () => {
    if (queueImagesOf(scene, mapName)) scene.load.off(FILE_COMPLETE, queueLook);
  };
  scene.load.on(FILE_COMPLETE, queueLook);
  // Files from an earlier city do not load again, so nothing would announce them.
  queueLook();
}

/** Returns whether all that tells which images to load has arrived. */
function queueImagesOf(scene: Phaser.Scene, mapName: string): boolean {
  const { json } = scene.cache;
  if (!json.exists(ELEMENTS_KEY) || !json.exists(mapKey(mapName))) return false;
  const climate = climateOf(scene, mapName);
  if (climate !== undefined && !json.exists(climateKey(climate))) {
    scene.load.json(climateKey(climate), `${WORLD_URL}/climates/${climate}/elements.json`);
    return false;
  }
  if (scene.registry.get(DRAWN_CLIMATE) === (climate ?? '')) return true;
  scene.registry.set(DRAWN_CLIMATE, climate ?? '');
  // Phones have no memory to spare for a climate that is not in view.
  for (const key of [GROUND_TEXTURE_KEY, WORLD_TEXTURE_KEY]) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
  }
  preloadElementImages(scene, mapName);
  return true;
}

export interface DrawnLevel extends Level {
  groundSheet: GroundSheet;
}

export function createLevel(scene: Phaser.Scene, mapName: string): DrawnLevel {
  const { legend, groundSheet, images } = parseElements(scene, mapName);
  const catalogue = parseProps(readJson<PropsFile>(scene, PROPS_KEY));
  const level = parseLevel(readJson<LevelFile>(scene, mapKey(mapName)), legend, catalogue);
  if (!scene.textures.exists(WORLD_TEXTURE_KEY)) mergeImages(scene, images);
  return { ...translatePlaces(mapName, level), groundSheet };
}

/** Images are looked up as frames of the merged texture, by the same name as in the catalogue. */
function mergeImages(scene: Phaser.Scene, images: readonly string[]): void {
  // An image that failed to load gets Phaser's missing-texture marker, which `get` falls back to.
  const sizes = images.map((name) => {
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
  return (maps ?? []).map(translateMap);
}

function preloadElementImages(scene: Phaser.Scene, mapName: string): void {
  const elements = tryToParseElements(scene, mapName);
  if (!elements) return;
  const { image, frameWidth, frameHeight } = elements.groundSheet;
  scene.load.spritesheet(GROUND_TEXTURE_KEY, `${WORLD_URL}/${image}`, { frameWidth, frameHeight });
  for (const name of elements.images) {
    const url = `${WORLD_URL}/${name}`;
    if (name.endsWith('.svg')) scene.load.svg(name, url);
    else scene.load.image(name, url);
  }
}

function tryToParseElements(scene: Phaser.Scene, mapName: string): WorldElements | undefined {
  try {
    return parseElements(scene, mapName);
  } catch {
    // Throwing here would stall the loader; createLevel parses the files again and reports it.
    return undefined;
  }
}

function parseElements(scene: Phaser.Scene, mapName: string): WorldElements {
  const base = readJson<WorldElementsFile>(scene, ELEMENTS_KEY);
  const climate = climateOf(scene, mapName);
  if (climate === undefined) return parseWorldElements(base);
  const look = readJson<ClimateElementsFile>(scene, climateKey(climate));
  return parseWorldElements(inClimate(base, climate, look));
}

const climateOf = (scene: Phaser.Scene, mapName: string) =>
  readJson<LevelFile>(scene, mapKey(mapName)).climate;

function readJson<Content>(scene: Phaser.Scene, key: string): Content {
  const content: Content | undefined = scene.cache.json.get(key);
  if (content === undefined) throw new Error(`World file '${key}' could not be loaded`);
  return content;
}
