import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseLevel } from '../map/level';
import { parseProps } from '../props/propCatalogue';
import { parseWorldElements } from '../world/elements';
import { readElementsFile, readMapFile, readPropsFile } from '../world/worldFiles';
import { CAMPAIGN, citiesOf, missionPlaces, parseCampaign } from './campaign';
import { missionDelivery } from './missionShift';

const { legend } = parseWorldElements(readElementsFile());
const catalogue = parseProps(readPropsFile());
const cityDelivery = (map: string) =>
  parseLevel(readMapFile(`${map}.json`), legend, catalogue).delivery!;

describe.each(citiesOf(CAMPAIGN))('$name', ({ map, missions }) => {
  const delivery = cityDelivery(map);

  it.each(missions)('has every address of the mission $name', (mission) => {
    const { places, goals } = missionDelivery(delivery, mission);
    expect(places.deliveries.map(({ id }) => id)).toEqual(mission.deliveries);
    expect(new Set(mission.deliveries).size).toBe(mission.deliveries.length);
    expect(goals.maxCollisions).toBe(mission.maxCollisions);
  });

  it('visits every address before the city is finished', () => {
    const visited = new Set(
      missions.filter(({ bonus }) => !bonus).flatMap(({ deliveries }) => deliveries),
    );
    expect([...visited].sort()).toEqual(delivery.places.deliveries.map(({ id }) => id).sort());
  });

  it('has a picture for the list of missions', () => {
    expect(existsSync(`public/assets/cities/${map}.webp`)).toBe(true);
  });

  it('offers something more in the full version', () => {
    expect(missions.filter(({ bonus }) => bonus)).toHaveLength(1);
  });
});

describe('the cities of a climate', () => {
  it.each(CAMPAIGN.climates)('all look like $name', ({ cities }) => {
    const looks = cities.map(({ map }) => readMapFile(`${map}.json`).climate);
    expect(new Set(looks).size).toBe(1);
  });
});

describe('mistakes in the campaign', () => {
  const [first] = missionPlaces(CAMPAIGN);
  const { climate, city, mission } = first!;
  const withMissions = (missions: (typeof mission)[]) => () =>
    parseCampaign({ climates: [{ ...climate, cities: [{ ...city, missions }] }] });

  it('are rejected', () => {
    expect(withMissions([mission, mission])).toThrow(/id of its own/);
    expect(withMissions([{ ...mission, bonus: true }])).toThrow(/every player/);
    expect(() =>
      missionDelivery(cityDelivery(city.map), { ...mission, deliveries: ['?'] }),
    ).toThrow(/unknown address '\?'/);
  });
});
