import type { ShiftGoals } from '../delivery/shift';
import missions from './missions.json';

/** Shape of `missions.json`: the whole game in the order in which it is played. */
export interface Campaign {
  climates: readonly Climate[];
}

/** Cities that look alike. */
export interface Climate {
  id: string;
  name: string;
  cities: readonly City[];
}

export interface City {
  /** File name in `maps/`, without `.json`; it also identifies the city. */
  map: string;
  name: string;
  /** What the city is like to drive around, in one sentence. */
  description: string;
  missions: readonly Mission[];
}

export interface Mission extends ShiftGoals {
  /** Progress is saved under it, so it must never change. */
  id: string;
  name: string;
  /** What the player is told before the shift. */
  brief: string;
  /** Ids of the addresses on the map that wait for a parcel. */
  deliveries: readonly string[];
  /** How busy the roads are compared to the usual traffic; 1 when left out. */
  traffic?: number;
  /** Only for players with the full version, and never needed to reach the next city. */
  bonus?: boolean;
}

/** A mission with where it is on the way through the campaign. */
export interface MissionPlace {
  climate: Climate;
  city: City;
  mission: Mission;
}

export function parseCampaign({ climates }: Campaign): Campaign {
  const missions = climates.flatMap(({ cities }) => cities.flatMap((city) => city.missions));
  const ids = new Set(missions.map(({ id }) => id));
  if (ids.size !== missions.length) throw new Error('Every mission needs an id of its own');
  for (const { map, missions } of climates.flatMap(({ cities }) => cities)) {
    if (missions.every(({ bonus }) => bonus)) {
      throw new Error(`City '${map}' needs a mission that every player can play`);
    }
  }
  return { climates };
}

export const CAMPAIGN = parseCampaign(missions);

export function citiesOf({ climates }: Campaign): readonly City[] {
  return climates.flatMap(({ cities }) => cities);
}

/** In the order in which they are played. */
export function missionPlaces({ climates }: Campaign): readonly MissionPlace[] {
  return climates.flatMap((climate) =>
    climate.cities.flatMap((city) => city.missions.map((mission) => ({ climate, city, mission }))),
  );
}
