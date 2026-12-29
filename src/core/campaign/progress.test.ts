import { describe, expect, it } from 'vitest';
import type { Campaign, City, Mission } from './campaign';
import { missionPlaces } from './campaign';
import {
  currentMission,
  isPassed,
  mergeProgress,
  missionAccess,
  NEW_CAMPAIGN,
  nextMission,
  parseProgress,
  reachedMilestone,
  withResult,
  type CampaignProgress,
} from './progress';

const mission = (id: string, bonus = false): Mission => ({
  id,
  name: id,
  brief: '',
  deliveries: ['A'],
  durationSeconds: 60,
  threeStarSeconds: 30,
  bonus,
});
const city = (map: string, ...missions: Mission[]): City => ({
  map,
  name: map,
  description: '',
  missions,
});
const campaign: Campaign = {
  climates: [
    {
      id: 'green',
      name: 'Green',
      cities: [city('one', mission('1a'), mission('1b'), mission('1+', true))],
    },
    {
      id: 'cold',
      name: 'Cold',
      cities: [city('two', mission('2a')), city('three', mission('3a'))],
    },
  ],
};

const passed = (...ids: string[]): CampaignProgress =>
  Object.fromEntries(ids.map((id) => [id, { points: 100, stars: 1 as const }]));
const accessTo = (id: string, progress: CampaignProgress, hasFullVersion = false) =>
  missionAccess(
    { campaign, progress, hasFullVersion },
    missionPlaces(campaign).find((place) => place.mission.id === id)!,
  );
const next = (progress: CampaignProgress, hasFullVersion = false) =>
  nextMission({ campaign, progress, hasFullVersion })?.mission.id;

describe('missionAccess', () => {
  it('opens the missions of a city one by one', () => {
    expect(accessTo('1a', NEW_CAMPAIGN)).toBe('open');
    expect(accessTo('1b', NEW_CAMPAIGN)).toBe('locked');
    expect(accessTo('1b', passed('1a'))).toBe('open');
  });

  it('opens a city, also in another climate, once the one before it is finished', () => {
    expect(accessTo('2a', passed('1a'))).toBe('locked');
    expect(accessTo('2a', passed('1a', '1b'))).toBe('open');
    expect(accessTo('3a', passed('1a', '1b'))).toBe('locked');
  });

  it('does not count a shift without a star', () => {
    expect(accessTo('1b', { '1a': { points: 100, stars: 0 } })).toBe('locked');
  });

  it('opens a bonus mission only with the full version and in an open city', () => {
    expect(accessTo('1+', NEW_CAMPAIGN)).toBe('needsFullVersion');
    expect(accessTo('1+', NEW_CAMPAIGN, true)).toBe('open');
  });
});

describe('nextMission', () => {
  it('leads through the campaign without the bonus missions', () => {
    expect(next(NEW_CAMPAIGN)).toBe('1a');
    expect(next(passed('1a', '1b'))).toBe('2a');
    expect(next(passed('1a', '1b', '2a', '3a'))).toBeUndefined();
  });

  it('leaves the bonus missions for the end', () => {
    expect(next(passed('1a', '1b'), true)).toBe('2a');
    expect(next(passed('1a', '1b', '2a', '3a'), true)).toBe('1+');
  });

  it('starts over with the first mission once everything is passed', () => {
    const progress = passed('1a', '1b', '2a', '3a');
    const state = { campaign, progress, hasFullVersion: false };
    expect(currentMission(state).mission.id).toBe('1a');
  });
});

describe('withResult', () => {
  it('keeps the best points and stars of every shift', () => {
    const first = withResult(NEW_CAMPAIGN, '1a', { points: 300, stars: 2 });
    expect(isPassed(first, '1a')).toBe(true);
    const second = withResult(first, '1a', { points: 350, stars: 1 });
    expect(second['1a']).toEqual({ points: 350, stars: 2 });
  });
});

describe('mergeProgress', () => {
  it('keeps the missions of both and the best result of those played in each', () => {
    const one = { '1a': { points: 300, stars: 1 }, '1b': { points: 50, stars: 1 } } as const;
    const other = { '1a': { points: 200, stars: 3 }, '2a': { points: 70, stars: 2 } } as const;
    expect(mergeProgress(one, other)).toEqual({
      '1a': { points: 300, stars: 3 },
      '1b': { points: 50, stars: 1 },
      '2a': { points: 70, stars: 2 },
    });
  });
});

describe('reachedMilestone', () => {
  const milestone = (before: CampaignProgress, after: CampaignProgress) =>
    reachedMilestone(campaign, before, after);

  it('tells which city has opened', () => {
    expect(milestone(passed('1a'), passed('1a', '1b'))).toMatchObject({
      type: 'cityOpened',
      city: { map: 'two' },
    });
  });

  it('tells about the end of the campaign', () => {
    const before = passed('1a', '1b', '2a');
    expect(milestone(before, { ...before, ...passed('3a') })).toEqual({ type: 'campaignFinished' });
  });

  it('says nothing when a mission is played again or the city is not finished yet', () => {
    expect(milestone(passed('1a', '1b'), passed('1a', '1b'))).toBeUndefined();
    expect(milestone(NEW_CAMPAIGN, passed('1a'))).toBeUndefined();
  });
});

describe('parseProgress', () => {
  it('keeps what makes sense of a saved campaign', () => {
    const saved = { '1a': { points: 100, stars: 2 }, '1b': { points: 'many', stars: 7 }, x: null };
    expect(parseProgress(saved)).toEqual({ '1a': { points: 100, stars: 2 } });
    expect(parseProgress(null)).toEqual(NEW_CAMPAIGN);
    expect(parseProgress('broken')).toEqual(NEW_CAMPAIGN);
  });
});
