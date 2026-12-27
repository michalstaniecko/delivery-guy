import { parseLevel, type Level } from '../map/level';
import { parseProps } from '../props/propCatalogue';
import { parseWorldElements } from '../world/elements';
import { readElementsFile, readMapFile, readPropsFile } from '../world/worldFiles';

/** A real map for tests. */
export function readTestLevel(file = 'zielona-dolina.json'): Level {
  const { legend } = parseWorldElements(readElementsFile());
  return parseLevel(readMapFile(file), legend, parseProps(readPropsFile()));
}
