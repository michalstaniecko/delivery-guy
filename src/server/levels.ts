import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseLevel, type Level, type LevelFile } from '../core/map/level';
import type { MapEntry } from '../core/map/mapCatalogue';
import { parseProps, type PropsFile } from '../core/props/propCatalogue';
import { parseWorldElements, type WorldElementsFile } from '../core/world/elements';

export interface OnlineMap {
  name: string;
  level: Level;
  maxPlayers: number;
}

/** Reads every map offered in the menu at once, so that a broken file stops the server's start. */
export function readOnlineMaps(worldFolder: string): ReadonlyMap<string, OnlineMap> {
  const readJson = <Content>(path: string) =>
    JSON.parse(readFileSync(join(worldFolder, path), 'utf8')) as Content;
  const { legend } = parseWorldElements(readJson<WorldElementsFile>('elements.json'));
  const props = parseProps(readJson<PropsFile>('props.json'));
  return new Map(
    readJson<readonly MapEntry[]>('maps.json').map(({ id, name, maxPlayers }) => {
      const level = parseLevel(readJson<LevelFile>(`maps/${id}.json`), legend, props);
      return [id, { name, level, maxPlayers }];
    }),
  );
}
