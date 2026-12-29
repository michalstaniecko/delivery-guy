import type { City, Mission, MissionPlace } from '../core/campaign/campaign';
import {
  isCityFinished,
  isCityOpen,
  missionAccess,
  type CampaignState,
} from '../core/campaign/progress';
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
      el('h3', {}, climate.name),
      el('div', { class: 'climate__cities' }, ...cards),
    );
  });
  return [
    el('h2', {}, 'Misje'),
    el('div', { class: 'climates' }, ...sections),
    el('div', { class: 'actions' }, button('Wróć', actions.goBack, 'primary')),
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
  const hint = isOpen || !cityBefore ? city.description : `Najpierw zalicz: ${cityBefore.name}.`;
  return el(
    'article',
    { class: isOpen ? 'city' : 'city city--locked', 'aria-label': city.name },
    el('img', {
      class: 'city__view',
      src: `assets/cities/${city.map}.webp`,
      alt: '',
      width: '480',
      height: '200',
      loading: 'lazy',
    }),
    el(
      'h4',
      {},
      city.name,
      ...(isFinished ? [el('span', { class: 'city__done' }, 'Zaliczone')] : []),
    ),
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
    el('span', { class: 'mission__name' }, mission.name),
    statusOf(state, mission, access, openFullVersion !== undefined),
  );
  return row;
}

function statusOf(
  { progress }: CampaignState,
  { id, bonus }: Mission,
  access: ReturnType<typeof missionAccess>,
  canBuy: boolean,
): HTMLElement {
  if (access === 'open') return stars(progress[id]?.stars ?? 0);
  const label = bonus ? (canBuy ? 'Pełna wersja' : 'W aplikacji') : 'Zablokowana';
  return el('span', { class: 'mission__status' }, label);
}
