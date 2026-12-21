import type { BestResult } from '../core/delivery/bestResult';
import { formatClock } from '../core/delivery/clock';
import { SCORE_RULES, type ShiftResult } from '../core/delivery/score';
import { SHIFT_RULES } from '../core/delivery/shift';
import { button, el, stars } from './dom';
import { parcels } from './plural';

export interface MenuActions {
  play(): void;
  restart(): void;
  openHelp(): void;
  openOptions(): void;
  quitToStart(): void;
}

export interface FinishedShift {
  result: ShiftResult;
  isNewBest: boolean;
}

/** `parcelCount` is undefined on a map without places, where the player just drives. */
export function startScreen(
  actions: MenuActions,
  parcelCount: number | undefined,
  best: BestResult | undefined,
): HTMLElement[] {
  const isDelivery = parcelCount !== undefined;
  const pitch = isDelivery
    ? 'Jesteś kurierem w małym miasteczku. Wybierz trasę, rozwieź paczki pod wszystkie adresy i zdąż przed końcem zmiany.'
    : 'Na tej mapie nie ma paczek ani zegara. Pojeździj po miasteczku, jak długo chcesz.';
  return [
    el('h1', { class: 'logo' }, 'Delivery ', el('span', { class: 'logo__tape' }, 'Guy')),
    el('p', { class: 'pitch' }, pitch),
    ...(isDelivery ? [shipmentLabel(parcelCount, best)] : []),
    actionList(
      button(isDelivery ? 'Zacznij zmianę' : 'Jedź', actions.play, 'primary'),
      button('Jak grać', actions.openHelp),
      button('Opcje', actions.openOptions),
    ),
  ];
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
  { result, isNewBest }: FinishedShift,
  best: BestResult | undefined,
): HTMLElement[] {
  const { delivered, total, secondsUsed, points, stars: earned } = result;
  return [
    el('h2', {}, delivered === total ? 'Wszystko dowiezione!' : 'Koniec czasu'),
    stars(earned),
    el(
      'dl',
      { class: 'label' },
      field('Paczki', `${delivered} z ${total}`),
      field('Czas', formatClock(secondsUsed)),
      field('Punkty', String(points)),
      field('Rekord', isNewBest ? 'Nowy!' : String(best?.points ?? 0)),
    ),
    el('p', {}, nextGoal(earned)),
    actionList(
      button('Jeszcze raz (R)', actions.restart, 'primary'),
      button('Ekran startowy', actions.quitToStart),
    ),
  ];
}

function shipmentLabel(parcelCount: number, best: BestResult | undefined): HTMLElement {
  return el(
    'dl',
    { class: 'label' },
    field('Do rozwiezienia', parcels(parcelCount)),
    field('Czas zmiany', formatClock(SHIFT_RULES.durationSeconds)),
    field('Na auto wchodzi', parcels(SHIFT_RULES.parcelCapacity)),
    field('Twój rekord', ...(best ? [`${best.points} `, stars(best.stars)] : ['jeszcze brak'])),
  );
}

function field(name: string, ...value: (Node | string)[]): HTMLElement {
  return el('div', { class: 'label__field' }, el('dt', {}, name), el('dd', {}, ...value));
}

function actionList(...buttons: HTMLButtonElement[]): HTMLElement {
  return el('div', { class: 'actions' }, ...buttons);
}

function nextGoal(earned: ShiftResult['stars']): string {
  switch (earned) {
    case 3:
      return 'Najlepsza ocena!';
    case 2:
      return `Trzecia gwiazdka: dowieź komplet w ${formatClock(SCORE_RULES.threeStarSeconds)}.`;
    case 1:
      return 'Druga gwiazdka: dowieź wszystkie paczki.';
    case 0:
      return `Pierwsza gwiazdka: dowieź ${parcels(SCORE_RULES.parcelsForFirstStar)}.`;
  }
}
