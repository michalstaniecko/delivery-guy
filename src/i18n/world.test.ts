import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { CAMPAIGN, citiesOf } from '../core/campaign/campaign';
import type { MapEntry } from '../core/map/mapCatalogue';
import { setLanguage } from './current';
import { cityTexts, translateMap, WORLD_TEXTS } from './world';

const placeIdsOf = (map: string): string[] =>
  JSON.parse(readFileSync(`public/assets/world/maps/${map}.json`, 'utf8')).places.deliveries.map(
    ({ id }: { id: string }) => id,
  );

const cities = citiesOf(CAMPAIGN);

describe.each(Object.entries(WORLD_TEXTS))('names of the world in %s', (_language, world) => {
  it('cover every climate, city and mission of the campaign, and nothing else', () => {
    expect(Object.keys(world.climates).sort()).toEqual(
      CAMPAIGN.climates.map(({ id }) => id).sort(),
    );
    expect(Object.keys(world.cities).sort()).toEqual(cities.map(({ map }) => map).sort());
    expect(Object.keys(world.missions).sort()).toEqual(
      cities.flatMap(({ missions }) => missions.map(({ id }) => id)).sort(),
    );
  });

  it.each(cities.map(({ map }) => map))('cover every address of %s', (map) => {
    expect(Object.keys(world.cities[map]!.places)).toEqual(placeIdsOf(map));
  });
});

describe('a map that nobody has translated', () => {
  const map: MapEntry = { id: 'nowa', name: 'Nowa mapa', size: 'small', maxPlayers: 2 };
  afterEach(() => setLanguage('pl'));

  it('keeps its own name', () => {
    setLanguage('en');
    expect(translateMap(map).name).toBe('Nowa mapa');
  });
});

it('Polish names come from the files of the game', () => {
  expect(cityTexts(cities[0]!)).toBe(cities[0]);
});
