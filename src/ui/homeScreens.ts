import type { Milestone } from '../core/campaign/progress';
import type { BestResult } from '../core/delivery/bestResult';
import { formatClock } from '../core/delivery/clock';
import { parcelsForFirstStar, type ScoreBreakdown, type ShiftResult } from '../core/delivery/score';
import type { ShiftGoals } from '../core/delivery/shift';
import { OFFENCES } from '../core/roadRules/drivingRecord';
import { texts } from '../i18n/current';
import { cityTexts } from '../i18n/world';
import { actionList, button, el, field, stars, withShortcut } from './dom';

export interface MenuActions {
  /** Back to the drive under the menu. */
  resume(): void;
  restart(): void;
  openBriefing(): void;
  /** Gives up the shift to choose another car for the same mission. */
  changeCar(): void;
  openHelp(): void;
  openOptions(): void;
  playOnline(): void;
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
  const { common, pause } = texts();
  return [
    el('h2', {}, pause.title),
    actionList(
      button(common.backToDriving, actions.resume, 'primary'),
      button(pause.restart, actions.restart),
      button(common.howToPlay, actions.openHelp),
      button(common.options, actions.openOptions),
      button(pause.startScreen, actions.quitToStart),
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
  const { common, result: words } = texts();
  return [
    el('h2', {}, headline(result)),
    stars(earned),
    ...(milestone ? [el('p', { class: 'milestone' }, celebrate(milestone))] : []),
    el(
      'dl',
      { class: 'label' },
      field(common.parcels, common.partOf(delivered, total)),
      field(words.time, formatClock(secondsUsed)),
      field(common.points, String(points)),
      field(common.best, isNewBest ? words.newBest : String(best?.points ?? 0)),
    ),
    scoreBreakdown(breakdown),
    el('p', {}, nextGoal(result, goals)),
    ...(isTestDrive ? [el('p', {}, words.testDrive)] : []),
    actionList(
      ...(playNext ? [button(words.nextMission, playNext, 'primary')] : []),
      withShortcut(button(common.again, actions.restart, playNext ? 'plain' : 'primary'), 'R'),
      button(common.missions, actions.openMissions),
      button(words.changeCar, actions.changeCar),
    ),
  ];
}

function headline({ delivered, total, isCargoBroken }: ShiftResult): string {
  const { broken, complete, timeOver } = texts().result;
  if (isCargoBroken) return broken;
  return delivered === total ? complete : timeOver;
}

function celebrate(milestone: Milestone): string {
  const { cityFinished, campaignFinished } = texts().result;
  return milestone.type === 'cityOpened'
    ? cityFinished(cityTexts(milestone.city).name)
    : campaignFinished;
}

function scoreBreakdown({ parcels, time, driving, penalties }: ScoreBreakdown): HTMLElement {
  const { result: words, offences } = texts();
  const row = (name: string, points: string) => [el('dt', {}, name), el('dd', {}, points)];
  return el(
    'dl',
    { class: 'breakdown', 'aria-label': words.breakdown },
    ...row(words.deliveries, `+${parcels}`),
    ...row(words.timeLeft, `+${time}`),
    ...row(words.laneDriving, `+${driving}`),
    ...OFFENCES.filter((offence) => penalties[offence] > 0).flatMap((offence) =>
      row(offences[offence].name, `−${penalties[offence]}`),
    ),
  );
}

function nextGoal({ stars: earned, total, isCargoBroken }: ShiftResult, goals: ShiftGoals): string {
  const { parcels, collisions, result: words } = texts();
  if (isCargoBroken) return words.fragileLimit(collisions(goals.maxCollisions ?? 0));
  switch (earned) {
    case 3:
      return words.bestGrade;
    case 2:
      return words.thirdStar(formatClock(goals.threeStarSeconds));
    case 1:
      return words.secondStar;
    case 0:
      return words.firstStar(parcels(parcelsForFirstStar(total)));
  }
}
