import type { MatchMode } from '../../core/match/matchModes';
import { teamPoints, teamStars } from '../../core/match/matchScore';
import { texts } from '../../i18n/current';
import { actionList, button, el, field, stars } from '../dom';
import { waiting } from './lobbyScreen';

export interface MatchResultView {
  mode: MatchMode;
  players: readonly ResultPlayer[];
  missedCount: number;
  /** What those earned for the team who left before the end. */
  departed: { points: number; deliveredCount: number };
  isHost: boolean;
}

interface ResultPlayer {
  name: string;
  isMe: boolean;
  points: number;
  deliveredCount: number;
}

export interface MatchResultActions {
  playAgain(): void;
  backToLobby(): void;
  leaveRoom(): void;
}

export function matchResultScreen(
  view: MatchResultView,
  actions: MatchResultActions,
): HTMLElement[] {
  const { common, lobby, matchResult } = texts();
  const ranking = [...view.players].sort((a, b) => b.points - a.points);
  return [
    ...(view.mode === 'coop' ? teamResult(view) : raceResult(ranking)),
    el('ol', { class: 'ranking' }, ...ranking.map(rankedPlayer)),
    actionList(
      ...(view.isHost
        ? [
            button(common.again, actions.playAgain, 'primary'),
            button(matchResult.changeSetup, actions.backToLobby),
          ]
        : [waiting(lobby.waitingForHost)]),
      button(common.leaveRoom, actions.leaveRoom),
    ),
  ];
}

function teamResult({ players, missedCount, departed }: MatchResultView): HTMLElement[] {
  const { parcels, matchResult } = texts();
  const everyone = [...players, departed];
  const delivered = everyone.reduce((sum, { deliveredCount }) => sum + deliveredCount, 0);
  const points = teamPoints(
    everyone.map((player) => player.points),
    missedCount,
  );
  return [
    el('h2', {}, matchResult.shiftOver),
    stars(teamStars(delivered, missedCount)),
    el(
      'dl',
      { class: 'label' },
      field(matchResult.yourPoints, String(points)),
      field(matchResult.delivered, parcels(delivered)),
      field(matchResult.missed, parcels(missedCount)),
      field(matchResult.couriers, String(players.length)),
    ),
  ];
}

function raceResult(ranking: readonly ResultPlayer[]): HTMLElement[] {
  const [first, second] = ranking;
  const isTie = first !== undefined && first.points === second?.points;
  const { tie, youWin, wins } = texts().matchResult;
  const title = isTie ? tie : first?.isMe ? youWin : wins(first?.name ?? '');
  return [el('h2', {}, title)];
}

function rankedPlayer({ name, isMe, points, deliveredCount }: ResultPlayer): HTMLElement {
  const { parcels, matchResult } = texts();
  return el(
    'li',
    isMe ? { class: 'ranking__me' } : {},
    el('b', {}, name),
    el('span', {}, parcels(deliveredCount)),
    el('span', { class: 'ranking__points' }, matchResult.points(points)),
  );
}
