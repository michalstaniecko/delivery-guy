import { parseBestResult, type BestResult } from '../delivery/bestResult';
import { citiesOf, missionPlaces, type Campaign, type City, type MissionPlace } from './campaign';

/** The best result of every mission played, by its id. */
export type CampaignProgress = Readonly<Record<string, BestResult>>;

export const NEW_CAMPAIGN: CampaignProgress = {};

/**
 * `locked` waits for an earlier mission, `needsFullVersion` only for the player to buy the game.
 */
export type MissionAccess = 'open' | 'locked' | 'needsFullVersion';

/** What decides about the missions a player can choose from. */
export interface CampaignState {
  campaign: Campaign;
  progress: CampaignProgress;
  hasFullVersion: boolean;
}

export function parseProgress(saved: unknown): CampaignProgress {
  if (typeof saved !== 'object' || saved === null) return NEW_CAMPAIGN;
  return Object.fromEntries(
    Object.entries(saved).flatMap(([id, value]) => {
      const result = parseBestResult(value);
      return result ? [[id, result]] : [];
    }),
  );
}

/** Keeps the most points and the most stars, even when they come from different shifts. */
export function withResult(
  progress: CampaignProgress,
  missionId: string,
  { points, stars }: BestResult,
): CampaignProgress {
  const best = progress[missionId] ?? { points: 0, stars: 0 };
  return {
    ...progress,
    [missionId]: {
      points: Math.max(points, best.points),
      stars: stars > best.stars ? stars : best.stars,
    },
  };
}

/** Keeps the best of both, e.g. when the player has played in two tabs at once. */
export function mergeProgress(one: CampaignProgress, other: CampaignProgress): CampaignProgress {
  return Object.entries(other).reduce(
    (merged, [missionId, result]) => withResult(merged, missionId, result),
    one,
  );
}

export function isPassed(progress: CampaignProgress, missionId: string): boolean {
  return (progress[missionId]?.stars ?? 0) > 0;
}

export function isCityFinished({ missions }: City, progress: CampaignProgress): boolean {
  return missions.every(({ id, bonus }) => bonus || isPassed(progress, id));
}

/** A city opens once the one before it is finished. */
export function isCityOpen(
  { campaign, progress }: Pick<CampaignState, 'campaign' | 'progress'>,
  { map }: City,
): boolean {
  const cities = citiesOf(campaign);
  const before = cities.slice(
    0,
    cities.findIndex((city) => city.map === map),
  );
  return before.every((city) => isCityFinished(city, progress));
}

export function missionAccess(
  state: CampaignState,
  { city, mission }: Pick<MissionPlace, 'city' | 'mission'>,
): MissionAccess {
  if (!isCityOpen(state, city)) return 'locked';
  if (mission.bonus) return state.hasFullVersion ? 'open' : 'needsFullVersion';
  const before = city.missions.slice(0, city.missions.indexOf(mission));
  const isNext = before.every(({ id, bonus }) => bonus || isPassed(state.progress, id));
  // A mission that has been passed stays open even if one is later added in front of it.
  return isNext || isPassed(state.progress, mission.id) ? 'open' : 'locked';
}

/** Where the player left off, or undefined once there is nothing new left to play. */
export function nextMission(state: CampaignState): MissionPlace | undefined {
  const isWaiting = (place: MissionPlace) =>
    !isPassed(state.progress, place.mission.id) && missionAccess(state, place) === 'open';
  const waiting = missionPlaces(state.campaign).filter(isWaiting);
  return waiting.find(({ mission }) => !mission.bonus) ?? waiting[0];
}

/** The mission to show when the game starts. */
export function currentMission(state: CampaignState): MissionPlace {
  return nextMission(state) ?? missionPlaces(state.campaign)[0]!;
}

/** What passing a mission has led to, to be celebrated in its result. */
export type Milestone = { type: 'cityOpened'; city: City } | { type: 'campaignFinished' };

export function reachedMilestone(
  campaign: Campaign,
  before: CampaignProgress,
  after: CampaignProgress,
): Milestone | undefined {
  const cities = citiesOf(campaign);
  const justFinished = cities.findIndex(
    (city) => !isCityFinished(city, before) && isCityFinished(city, after),
  );
  if (justFinished < 0) return undefined;
  const opened = cities[justFinished + 1];
  return opened ? { type: 'cityOpened', city: opened } : { type: 'campaignFinished' };
}
