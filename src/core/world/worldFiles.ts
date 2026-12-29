import { existsSync, readdirSync, readFileSync } from 'node:fs';
import type { LevelFile } from '../map/level';
import type { MapEntry } from '../map/mapCatalogue';
import type { PropsFile } from '../props/propCatalogue';
import type { ClimateElementsFile, WorldElementsFile } from './elements';

/** Test access to the files the game downloads from `public/assets/world`. */
const WORLD_FOLDER = new URL('../../../public/assets/world/', import.meta.url);

const readJson = <Content>(path: string): Content =>
  JSON.parse(readFileSync(new URL(path, WORLD_FOLDER), 'utf8')) as Content;

export const readElementsFile = () => readJson<WorldElementsFile>('elements.json');
export const readClimateFile = (climate: string) =>
  readJson<ClimateElementsFile>(`climates/${climate}/elements.json`);
export const climates = () => readdirSync(new URL('climates/', WORLD_FOLDER));
export const readPropsFile = () => readJson<PropsFile>('props.json');
export const readMapFile = (file: string) => readJson<LevelFile>(`maps/${file}`);
export const readMapCatalogue = () => readJson<readonly MapEntry[]>('maps.json');
export const mapFiles = () =>
  readdirSync(new URL('maps/', WORLD_FOLDER)).filter((file) => file.endsWith('.json'));
export const worldFileExists = (path: string) => existsSync(new URL(path, WORLD_FOLDER));
