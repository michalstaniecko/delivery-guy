import type { MatchMode } from '../../core/match/matchModes';
import { teamPoints, teamStars } from '../../core/match/matchScore';
import { actionList, button, el, field, stars } from '../dom';
import { parcels } from '../plural';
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
  const ranking = [...view.players].sort((a, b) => b.points - a.points);
  return [
    ...(view.mode === 'coop' ? teamResult(view) : raceResult(ranking)),
    el('ol', { class: 'ranking' }, ...ranking.map(rankedPlayer)),
    actionList(
      ...(view.isHost
        ? [
            button('Jeszcze raz', actions.playAgain, 'primary'),
            button('Zmień auta lub tryb', actions.backToLobby),
          ]
        : [waiting('Czekamy na gospodarza')]),
      button('Wyjdź z pokoju', actions.leaveRoom),
    ),
  ];
}

function teamResult({ players, missedCount, departed }: MatchResultView): HTMLElement[] {
  const everyone = [...players, departed];
  const delivered = everyone.reduce((sum, { deliveredCount }) => sum + deliveredCount, 0);
  const points = teamPoints(
    everyone.map((player) => player.points),
    missedCount,
  );
  return [
    el('h2', {}, 'Koniec zmiany'),
    stars(teamStars(delivered, missedCount)),
    el(
      'dl',
      { class: 'label' },
      field('Wasze punkty', String(points)),
      field('Dowiezione', parcels(delivered)),
      field('Przepadło', parcels(missedCount)),
      field('Kurierzy', String(players.length)),
    ),
  ];
}

function raceResult(ranking: readonly ResultPlayer[]): HTMLElement[] {
  const [first, second] = ranking;
  const isTie = first !== undefined && first.points === second?.points;
  const title = isTie ? 'Remis!' : first?.isMe ? 'Wygrywasz!' : `Wygrywa ${first?.name ?? ''}`;
  return [el('h2', {}, title)];
}

function rankedPlayer({ name, isMe, points, deliveredCount }: ResultPlayer): HTMLElement {
  return el(
    'li',
    isMe ? { class: 'ranking__me' } : {},
    el('b', {}, name),
    el('span', {}, parcels(deliveredCount)),
    el('span', { class: 'ranking__points' }, `${points} pkt`),
  );
}
