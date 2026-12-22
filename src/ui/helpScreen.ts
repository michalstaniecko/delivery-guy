import { formatClock } from '../core/delivery/clock';
import { SCORE_RULES } from '../core/delivery/score';
import { SHIFT_RULES } from '../core/delivery/shift';
import { button, el, stars } from './dom';
import { parcels } from './plural';

export function helpScreen(goBack: () => void): HTMLElement[] {
  return [
    el('h2', {}, 'Jak grać'),
    el(
      'div',
      { class: 'help' },
      el(
        'div',
        { class: 'help__column' },
        section('Twoja zmiana', shiftSteps()),
        section('Strzałki i pola', legend()),
      ),
      el(
        'div',
        { class: 'help__column' },
        section('Sterowanie', controls()),
        section('Punkty i gwiazdki', scoring()),
        section('Rady na trasę', tips()),
      ),
    ),
    el('div', { class: 'actions' }, button('Wróć', goBack, 'primary')),
  ];
}

function section(title: string, content: HTMLElement): HTMLElement {
  return el('section', {}, el('h3', {}, title), content);
}

function shiftSteps(): HTMLElement {
  const capacity = parcels(SHIFT_RULES.parcelCapacity);
  return el(
    'ol',
    {},
    el('li', {}, `Ruszasz z magazynu. Na auto wchodzi najwyżej ${capacity}.`),
    el('li', {}, 'Jedź pod dowolny adres. Każda paczka pasuje do każdego adresu.'),
    el('li', {}, 'Zatrzymaj się na różowym polu i poczekaj, aż pasek nad autem się zapełni.'),
    el('li', {}, 'Gdy auto jest puste, wróć na niebieskie pole magazynu po kolejne paczki.'),
    el(
      'li',
      {},
      `Zmiana trwa ${formatClock(SHIFT_RULES.durationSeconds)}. Zegar rusza dopiero razem z autem.`,
    ),
  );
}

function controls(): HTMLElement {
  return el(
    'dl',
    { class: 'pairs' },
    ...pair([key('↑')], 'gaz'),
    ...pair([key('↓')], 'hamulec, a po zatrzymaniu wsteczny'),
    ...pair([key('←'), key('→')], 'skręt'),
    ...pair([key('Esc')], 'pauza i menu'),
    ...pair([key('R')], 'zmiana od nowa'),
  );
}

function legend(): HTMLElement {
  return el(
    'dl',
    { class: 'pairs' },
    ...pair([swatch('address')], 'adres, który czeka na paczkę'),
    ...pair([swatch('depot')], 'magazyn, gdy trzeba wrócić po paczki'),
    ...pair([swatch('served')], 'adres już obsłużony'),
    ...pair(
      [el('span', { class: 'badge' }, 'Szkoła ', el('b', {}, '85 m'))],
      'kierunek i odległość w linii prostej',
    ),
    ...pair([el('span', { class: 'badge badge--nearest' }, 'Szkoła')], 'najbliższy cel'),
  );
}

function scoring(): HTMLElement {
  const { pointsPerParcel, pointsPerSecondLeft, parcelsForFirstStar, threeStarSeconds } =
    SCORE_RULES;
  return el(
    'dl',
    { class: 'pairs' },
    ...pair([String(pointsPerParcel)], 'punktów za każdą paczkę'),
    ...pair(
      [String(pointsPerSecondLeft)],
      'punktów za każdą sekundę zapasu, jeśli dowieziesz komplet',
    ),
    ...pair([stars(1)], parcels(parcelsForFirstStar)),
    ...pair([stars(2)], 'wszystkie paczki'),
    ...pair([stars(3)], `wszystkie paczki w ${formatClock(threeStarSeconds)}`),
  );
}

function tips(): HTMLElement {
  return el(
    'ul',
    {},
    el('li', {}, 'Chodnik i trawa też są przejezdne, ale trawa mocno zwalnia auto.'),
    el('li', {}, 'Zaplanuj dwa kursy tak, żeby każdy obejmował adresy po jednej stronie miasta.'),
    el('li', {}, 'Zwolnij przed zakrętem. Przy dużej prędkości auto wpada w poślizg.'),
    el('li', {}, 'Zacznij hamować przed polem. Przejazd bez zatrzymania się nie liczy.'),
  );
}

function pair(term: (Node | string)[], description: string): HTMLElement[] {
  return [el('dt', {}, ...term), el('dd', {}, description)];
}

function key(name: string): HTMLElement {
  return el('kbd', {}, name);
}

function swatch(kind: 'address' | 'depot' | 'served'): HTMLElement {
  return el('span', { class: `swatch swatch--${kind}` });
}
