import type { City, Climate, Mission } from '../core/campaign/campaign';
import type { Level } from '../core/map/level';
import type { MapEntry } from '../core/map/mapCatalogue';
import { currentLanguage } from './current';
import type { Language } from './languages';
import { cs } from './world/cs';
import { de } from './world/de';
import { el } from './world/el';
import { en } from './world/en';
import { es } from './world/es';
import { fr } from './world/fr';
import { hr } from './world/hr';
import { it } from './world/it';
import { nl } from './world/nl';
import { pt } from './world/pt';
import type { MissionTexts, WorldTexts } from './world/worldTexts';

/** Anything not translated, such as a map that someone is working on, keeps its own name. */
export const WORLD_TEXTS: Readonly<Record<Exclude<Language, 'pl'>, WorldTexts>> = {
  en,
  de,
  cs,
  es,
  it,
  el,
  pt,
  fr,
  nl,
  hr,
};

function translation(): WorldTexts | undefined {
  const language = currentLanguage();
  return language === 'pl' ? undefined : WORLD_TEXTS[language];
}

export const climateName = ({ id, name }: Climate): string => translation()?.climates[id] ?? name;

export const cityTexts = (city: City): Pick<City, 'name' | 'description'> =>
  translation()?.cities[city.map] ?? city;

export const missionTexts = (mission: Mission): MissionTexts =>
  translation()?.missions[mission.id] ?? mission;

export const translateMap = (map: MapEntry): MapEntry => ({
  ...map,
  name: translation()?.cities[map.id]?.name ?? map.name,
});

export function translatePlaces<Translated extends Level>(
  mapName: string,
  level: Translated,
): Translated {
  const world = translation();
  const names = world?.cities[mapName]?.places;
  if (!world || !names || !level.delivery) return level;
  const { depot, deliveries } = level.delivery.places;
  const places = {
    depot: { ...depot, name: world.depot },
    deliveries: deliveries.map((place) => ({ ...place, name: names[place.id] ?? place.name })),
  };
  return { ...level, delivery: { ...level.delivery, places } };
}
