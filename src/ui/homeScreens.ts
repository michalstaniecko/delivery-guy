import type { Milestone } from '../core/campaign/progress';
import type { BestResult } from '../core/delivery/bestResult';
import { formatClock } from '../core/delivery/clock';
import { parcelsForFirstStar, type ScoreBreakdown, type ShiftResult } from '../core/delivery/score';
import type { ShiftGoals } from '../core/delivery/shift';
import { OFFENCES } from '../core/roadRules/drivingRecord';
import { actionList, button, el, field, stars, withShortcut } from './dom';
import { OFFENCE_LABELS } from './offenceLabels';
import { collisions, parcels } from './plural';

export interface MenuActions {
  play(): void;
  restart(): void;
  openHelp(): void;
  openOptions(): void;
  /** Undefined where the game cannot reach its server. */
  playOnline: (() => void) | undefined;
  /** Undefined in a browser, which cannot connect phones. */
  playNearby: (() => void) | undefined;
  openMissions(): void;
  /** Undefined where the full version cannot be bought. */
  openFullVersion: (() => void) | undefined;
  openTuning(): void;
  quitToStart(): void;
}

export interface FinishedShift {
  result: ShiftResult;
  isNewBest: boolean;
  goals: ShiftGoals;
  /** Driven with changed values, so nothing of it is saved. */
  isTestDrive: boolean;
  /** What this shift has opened in the campaign. */
  milestone: Milestone | undefined;
}

export function pauseScreen(actions: MenuActions): HTMLElement[] {
  return [
    el('h2', {}, 'Pauza'),
    actionList(
      button('Wróć do jazdy', actions.play, 'primary'),
      button('Zacznij od nowa', actions.restart),
      button('Jak grać', actions.openHelp),
      button('Opcje', actions.openOptions),
      button('Ekran startowy', actions.quitToStart),
    ),
  ];
}

export function resultScreen(
  actions: MenuActions,
  { result, isNewBest, goals, isTestDrive, milestone }: FinishedShift,
  best: BestResult | undefined,
  /** Undefined unless the campaign goes on from here. */
  playNext: (() => void) | undefined,
): HTMLElement[] {
  const { delivered, total, secondsUsed, points, breakdown, stars: earned } = result;
  return [
    el('h2', {}, headline(result)),
    stars(earned),
    ...(milestone ? [el('p', { class: 'milestone' }, celebrate(milestone))] : []),
    el(
      'dl',
      { class: 'label' },
      field('Paczki', `${delivered} z ${total}`),
      field('Czas', formatClock(secondsUsed)),
      field('Punkty', String(points)),
      field('Rekord', isNewBest ? 'Nowy!' : String(best?.points ?? 0)),
    ),
    scoreBreakdown(breakdown),
    el('p', {}, nextGoal(result, goals)),
    ...(isTestDrive
      ? [el('p', {}, 'Jazda ze zmienionymi ustawieniami nie liczy się do rekordów ani misji.')]
      : []),
    actionList(
      ...(playNext ? [button('Następna misja', playNext, 'primary')] : []),
      withShortcut(button('Jeszcze raz', actions.restart, playNext ? 'plain' : 'primary'), 'R'),
      button('Misje', actions.openMissions),
      button('Zmień auto', actions.quitToStart),
    ),
  ];
}

function headline({ delivered, total, isCargoBroken }: ShiftResult): string {
  if (isCargoBroken) return 'Paczki się potłukły';
  return delivered === total ? 'Wszystko dowiezione!' : 'Koniec czasu';
}

function celebrate(milestone: Milestone): string {
  return milestone.type === 'cityOpened'
    ? `Miasto zaliczone! Czeka na Ciebie ${milestone.city.name}.`
    : 'To było ostatnie miasto. Cała kampania zaliczona, gratulacje!';
}

function scoreBreakdown({ parcels, time, driving, penalties }: ScoreBreakdown): HTMLElement {
  const row = (name: string, points: string) => [el('dt', {}, name), el('dd', {}, points)];
  return el(
    'dl',
    { class: 'breakdown', 'aria-label': 'Skąd te punkty' },
    ...row('Dostawy', `+${parcels}`),
    ...row('Zapas czasu', `+${time}`),
    ...row('Jazda swoim pasem', `+${driving}`),
    ...OFFENCES.filter((offence) => penalties[offence] > 0).flatMap((offence) =>
      row(OFFENCE_LABELS[offence].name, `−${penalties[offence]}`),
    ),
  );
}

function nextGoal({ stars: earned, total, isCargoBroken }: ShiftResult, goals: ShiftGoals): string {
  if (isCargoBroken) return `Te paczki znoszą najwyżej ${collisions(goals.maxCollisions ?? 0)}.`;
  switch (earned) {
    case 3:
      return 'Najlepsza ocena!';
    case 2:
      return `Trzecia gwiazdka: dowieź komplet w ${formatClock(goals.threeStarSeconds)}.`;
    case 1:
      return 'Druga gwiazdka: dowieź wszystkie paczki.';
    case 0:
      return `Pierwsza gwiazdka: dowieź ${parcels(parcelsForFirstStar(total))}.`;
  }
}
