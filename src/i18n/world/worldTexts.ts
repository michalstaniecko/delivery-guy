/**
 * Names and descriptions of the world in another language. In Polish they are in `missions.json`
 * and in the files of the maps, which these texts refer to by id.
 */
export interface WorldTexts {
  climates: Readonly<Record<string, string>>;
  /** Every city has one, by the same name. */
  depot: string;
  cities: Readonly<Record<string, CityTexts>>;
  missions: Readonly<Record<string, MissionTexts>>;
}

export interface CityTexts {
  name: string;
  description: string;
  places: Readonly<Record<string, string>>;
}

export interface MissionTexts {
  name: string;
  brief: string;
}
