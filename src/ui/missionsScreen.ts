import type { City, Mission, MissionPlace } from '../core/campaign/campaign';
import {
  isCityFinished,
  isCityOpen,
  missionAccess,
  type CampaignState,
} from '../core/campaign/progress';
import { texts } from '../i18n/current';
import { cityTexts, climateName, missionTexts } from '../i18n/world';
import { button, el, stars } from './dom';

export interface MissionsActions {
  chooseMission(place: MissionPlace): void;
  /** Undefined where the full version cannot be bought, such as in a browser. */
  openFullVersion: (() => void) | undefined;
  goBack(): void;
}

/** Every mission of the game, grouped by the climates of the cities and the cities themselves. */
export function missionsScreen(
  state: CampaignState,
  chosen: MissionPlace | undefined,
  actions: MissionsActions,
): HTMLElement[] {
  const { climates } = state.campaign;
  let cityBefore: City | undefined;
  const sections = climates.map((climate) => {
    const cards = climate.cities.map((city) => {
      const card = cityCard(state, { climate, city }, cityBefore, chosen, actions);
      cityBefore = city;
      return card;
    });
    return el(
      'section',
      { class: 'climate', 'data-climate': climate.id },
      el('h3', {}, climateName(climate)),
      el('div', { class: 'climate__cities' }, ...cards),
    );
  });
  const { common } = texts();
  return [
    el('h2', {}, common.missions),
    el('div', { class: 'climates' }, ...sections),
    el('div', { class: 'actions' }, button(common.back, actions.goBack, 'primary')),
  ];
}

function cityCard(
  state: CampaignState,
  { climate, city }: Pick<MissionPlace, 'climate' | 'city'>,
  cityBefore: City | undefined,
  chosen: MissionPlace | undefined,
  actions: MissionsActions,
): HTMLElement {
  const isOpen = isCityOpen(state, city);
  const isFinished = isCityFinished(city, state.progress);
  const missions = city.missions.map((mission, index) =>
    el(
      'li',
      {},
      missionButton(
        state,
        { climate, city, mission },
        index + 1,
        mission === chosen?.mission,
        actions,
      ),
    ),
  );
  const { finishFirst, finished } = texts().missions;
  const { name, description } = cityTexts(city);
  const hint = isOpen || !cityBefore ? description : finishFirst(cityTexts(cityBefore).name);
  return el(
    'article',
    { class: isOpen ? 'city' : 'city city--locked', 'aria-label': name },
    el('img', {
      class: 'city__view',
      src: `assets/cities/${city.map}.webp`,
      alt: '',
      width: '480',
      height: '200',
      loading: 'lazy',
    }),
    el('h4', {}, name, ...(isFinished ? [el('span', { class: 'city__done' }, finished)] : [])),
    el('p', {}, hint),
    el('ol', { class: 'missions' }, ...missions),
  );
}

function missionButton(
  state: CampaignState,
  place: MissionPlace,
  number: number,
  isChosen: boolean,
  { chooseMission, openFullVersion }: MissionsActions,
): HTMLButtonElement {
  const { mission } = place;
  const access = missionAccess(state, place);
  const open = access === 'open' ? () => chooseMission(place) : undefined;
  const onClick = access === 'needsFullVersion' ? openFullVersion : open;
  const row = button('', onClick ?? (() => {}));
  row.classList.add('mission');
  row.disabled = onClick === undefined;
  if (isChosen) row.setAttribute('aria-current', 'true');
  row.append(
    el('span', { class: 'mission__number' }, mission.bonus ? '+' : String(number)),
    el('span', { class: 'mission__name' }, missionTexts(mission).name),
    statusOf(state, mission, access, openFullVersion !== undefined),
  );
  return row;
}

function statusOf(
  { progress, hasFullVersion }: CampaignState,
  { id, bonus }: Mission,
  access: ReturnType<typeof missionAccess>,
  canBuy: boolean,
): HTMLElement {
  if (access === 'open') return stars(progress[id]?.stars ?? 0);
  const { common, missions } = texts();
  const howToGet = canBuy ? common.fullVersion : missions.inApp;
  const label = bonus && !hasFullVersion ? howToGet : missions.locked;
  return el('span', { class: 'mission__status' }, label);
}
