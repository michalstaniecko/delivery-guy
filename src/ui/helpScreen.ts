import { formatClock } from '../core/delivery/clock';
import { VEHICLES, type VehicleId } from '../core/car/vehicles';
import { parcelsForFirstStar, SCORE_RULES } from '../core/delivery/score';
import { ROAD_RULES } from '../core/roadRules/drivingRecord';
import type { Delivery } from '../core/map/level';
import { button, el, stars } from './dom';
import { parcels } from './plural';
import { isTouchInUse } from './touchDevice';

/** Leaves the delivery rules out on a map without places, where `delivery` is undefined. */
export function helpScreen(
  delivery: Delivery | undefined,
  vehicle: VehicleId,
  goBack: () => void,
): HTMLElement[] {
  return [
    el('h2', {}, 'Jak grać'),
    el(
      'div',
      { class: 'help' },
      el(
        'div',
        { class: 'help__column' },
        ...(delivery ? [section('Twoja zmiana', shiftSteps(delivery, vehicle))] : []),
        section('Mapa i pola', legend()),
      ),
      el(
        'div',
        { class: 'help__column' },
        section('Sterowanie', isTouchInUse() ? touchControls() : controls()),
        ...(delivery ? [section('Punkty i gwiazdki', scoring(delivery))] : []),
        section('Rady na trasę', tips()),
      ),
    ),
    el('div', { class: 'actions' }, button('Wróć', goBack, 'primary')),
  ];
}

function section(title: string, content: HTMLElement): HTMLElement {
  return el('section', {}, el('h3', {}, title), content);
}

function shiftSteps({ goals }: Delivery, vehicle: VehicleId): HTMLElement {
  const capacity = parcels(VEHICLES[vehicle].parcelCapacity);
  return el(
    'ol',
    {},
    el('li', {}, `Ruszasz z magazynu. Na wybrane auto wchodzi najwyżej ${capacity}.`),
    el('li', {}, 'Jedź pod dowolny adres. Każda paczka pasuje do każdego adresu.'),
    el('li', {}, 'Zatrzymaj się na różowym polu i poczekaj, aż pasek nad autem się zapełni.'),
    el(
      'li',
      {},
      'Po kolejne paczki wróć na niebieskie pole magazynu. Nie musisz czekać, aż auto będzie puste.',
    ),
    el(
      'li',
      {},
      `Zmiana trwa ${formatClock(goals.durationSeconds)}. Zegar rusza dopiero razem z autem.`,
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
    ...pair([key('Spacja')], 'hamulec ręczny'),
    ...pair([key('Esc')], 'pauza i menu'),
    ...pair([key('R')], 'zmiana od nowa'),
  );
}

function touchControls(): HTMLElement {
  return el(
    'dl',
    { class: 'pairs' },
    ...pair([key('◀\uFE0E'), key('▶\uFE0E')], 'skręt'),
    ...pair([key('Gaz')], 'gaz'),
    ...pair([key('Hamulec')], 'hamulec, a po zatrzymaniu wsteczny'),
    ...pair([key('Ręczny')], 'hamulec ręczny'),
    ...pair([key('☰')], 'pauza i menu'),
    ...pair(['Gałka'], 'do wyboru w opcjach zamiast strzałek: auto skręca tam, gdzie ją wychylisz'),
  );
}

function legend(): HTMLElement {
  return el(
    'dl',
    { class: 'pairs' },
    ...pair([swatch('address')], 'adres, który czeka na paczkę'),
    ...pair([swatch('depot')], 'magazyn, w którym dobierasz paczki'),
    ...pair([swatch('served')], 'adres już obsłużony'),
    ...pair(
      [el('span', { class: 'badge' }, ...(isTouchInUse() ? [] : ['Szkoła ']), el('b', {}, '85 m'))],
      isTouchInUse()
        ? 'odległość do adresu w linii prostej'
        : 'nazwa adresu i odległość w linii prostej',
    ),
    ...pair(
      [el('span', { class: 'badge badge--nearest' }, isTouchInUse() ? '40 m' : 'Szkoła')],
      'najbliższy adres, a przy pustym aucie magazyn',
    ),
    ...(isTouchInUse()
      ? pair(
          [el('span', { class: 'edge-mark' })],
          'pasek na krawędzi ekranu: w tę stronę jest adres, a im dłuższy pasek, tym bliżej. W grze online przy pasku jest też nazwa',
        )
      : pair(
          ['Mapa'],
          'ulice wokół Twojego auta, w rogu ekranu. Różowe kropki to adresy, największa to najbliższy, a niebieski domek to magazyn. Dalsze cele są na brzegu',
        )),
  );
}

function scoring({ places, goals }: Delivery): HTMLElement {
  const { pointsPerParcel, pointsPerSecondLeft, metresInLanePerPoint, penalties } = SCORE_RULES;
  const { secondsPerOffence } = ROAD_RULES;
  return el(
    'dl',
    { class: 'pairs' },
    ...pair([String(pointsPerParcel)], 'punktów za każdą paczkę'),
    ...pair(
      [String(pointsPerSecondLeft)],
      'punktów za każdą sekundę zapasu, jeśli dowieziesz komplet',
    ),
    ...pair(['1'], `punkt za każde ${metresInLanePerPoint} m jazdy ulicą swoim pasem`),
    ...pair([`−${penalties.wrongWay}`], `za każde ${secondsPerOffence} sekundy jazdy pod prąd`),
    ...pair(
      [`−${penalties.onSidewalk}`],
      `za każde ${secondsPerOffence} sekundy jazdy po chodniku`,
    ),
    ...pair([`−${penalties.collision}`], 'za wjechanie w inny pojazd'),
    ...pair([stars(1)], parcels(parcelsForFirstStar(places.deliveries.length))),
    ...pair([stars(2)], 'wszystkie paczki'),
    ...pair([stars(3)], `wszystkie paczki w ${formatClock(goals.threeStarSeconds)}`),
  );
}

function tips(): HTMLElement {
  return el(
    'ul',
    {},
    el('li', {}, 'Trzymaj się prawej strony. Na wyprzedzanie masz chwilę bez kary.'),
    el('li', {}, 'Trawą wolno jechać na skróty, ale nie zwalnia na niej tylko auto terenowe.'),
    el('li', {}, 'Zaplanuj kursy tak, żeby każdy obejmował adresy po jednej stronie miasta.'),
    el('li', {}, 'Zwolnij przed zakrętem. Przy dużej prędkości auto wpada w poślizg.'),
    el(
      'li',
      {},
      'Omijaj ściany i inne auta. Pogięta blacha trze o koła: auto jedzie wolniej i ściąga na bok.',
    ),
    el('li', {}, 'W ciasnym zakręcie skręć i pociągnij ręczny, a auto zarzuci tyłem.'),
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
