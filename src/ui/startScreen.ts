import type { MissionPlace } from '../core/campaign/campaign';
import { texts } from '../i18n/current';
import { actionList, button, el } from './dom';
import type { MenuActions } from './homeScreens';
import { logoImage } from './logo';
import { nameMission } from './missionName';

/** The ways to play. What concerns a single mission waits for its briefing. */
export function startScreen(
  actions: MenuActions,
  /** Undefined on a map played outside the campaign. */
  mission: MissionPlace | undefined,
  hasFullVersion: boolean,
): HTMLElement[] {
  const { common } = texts();
  return [
    el('h1', { class: 'logo', 'aria-label': 'Rattletown' }, logoImage()),
    actionList(
      playButton(actions.openBriefing, mission),
      button(common.missions, actions.openMissions),
      button(common.playOnline, actions.playOnline),
      ...(actions.playNearby ? [button(common.playNearby, actions.playNearby)] : []),
      el(
        'div',
        { class: 'actions__more' },
        ...(actions.openFullVersion && !hasFullVersion
          ? [button(common.fullVersion, actions.openFullVersion)]
          : []),
        button(common.howToPlay, actions.openHelp),
        button(common.options, actions.openOptions),
      ),
    ),
  ];
}

function playButton(onClick: () => void, mission: MissionPlace | undefined): HTMLButtonElement {
  const target = button(texts().start.play, onClick, 'primary');
  if (mission) target.append(' ', el('span', { class: 'button__detail' }, nameMission(mission)));
  return target;
}
