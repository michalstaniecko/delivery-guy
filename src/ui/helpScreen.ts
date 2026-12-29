import { formatClock } from '../core/delivery/clock';
import { VEHICLES, type VehicleId } from '../core/car/vehicles';
import { parcelsForFirstStar, SCORE_RULES } from '../core/delivery/score';
import { ROAD_RULES } from '../core/roadRules/drivingRecord';
import type { Delivery } from '../core/map/level';
import { texts } from '../i18n/current';
import { button, el, stars } from './dom';
import { isTouchInUse } from './touchDevice';

/** Leaves the delivery rules out on a map without places, where `delivery` is undefined. */
export function helpScreen(
  delivery: Delivery | undefined,
  vehicle: VehicleId,
  goBack: () => void,
): HTMLElement[] {
  const { common, help } = texts();
  return [
    el('h2', {}, common.howToPlay),
    el(
      'div',
      { class: 'help' },
      el(
        'div',
        { class: 'help__column' },
        ...(delivery ? [section(help.yourShift, shiftSteps(delivery, vehicle))] : []),
        section(help.mapAndFields, legend()),
      ),
      el(
        'div',
        { class: 'help__column' },
        section(help.controls, isTouchInUse() ? touchControls() : controls()),
        ...(delivery ? [section(help.pointsAndStars, scoring(delivery))] : []),
        section(help.tips, tips()),
      ),
    ),
    el('div', { class: 'actions' }, button(common.back, goBack, 'primary')),
  ];
}

function section(title: string, content: HTMLElement): HTMLElement {
  return el('section', {}, el('h3', {}, title), content);
}

function shiftSteps({ goals }: Delivery, vehicle: VehicleId): HTMLElement {
  const { parcels, help } = texts();
  const { steps } = help;
  const capacity = parcels(VEHICLES[vehicle].parcelCapacity);
  return el(
    'ol',
    {},
    el('li', {}, steps.start(capacity)),
    el('li', {}, steps.anyAddress),
    el('li', {}, steps.stop),
    el('li', {}, steps.reload),
    el('li', {}, steps.clock(formatClock(goals.durationSeconds))),
  );
}

function controls(): HTMLElement {
  const { keys } = texts().help;
  return el(
    'dl',
    { class: 'pairs' },
    ...pair([key('↑')], keys.accelerate),
    ...pair([key('↓')], keys.brake),
    ...pair([key('←'), key('→')], keys.steer),
    ...pair([key(keys.space)], keys.handbrake),
    ...pair([key('Esc')], keys.pause),
    ...pair([key('R')], keys.restart),
  );
}

function touchControls(): HTMLElement {
  const { help, controls } = texts();
  const { keys } = help;
  const { faces } = controls;
  return el(
    'dl',
    { class: 'pairs' },
    ...pair([key('◀\uFE0E'), key('▶\uFE0E')], keys.steer),
    ...pair([key(faces.accelerator)], keys.accelerate),
    ...pair([key(faces.brake)], keys.brake),
    ...pair([key(faces.handbrake)], keys.handbrake),
    ...pair([key('☰')], keys.pause),
    ...pair([controls.stick], keys.stick),
  );
}

function legend(): HTMLElement {
  const { legend } = texts().help;
  return el(
    'dl',
    { class: 'pairs' },
    ...pair([swatch('address')], legend.address),
    ...pair([swatch('depot')], legend.depot),
    ...pair([swatch('served')], legend.served),
    ...pair(
      [
        el(
          'span',
          { class: 'badge' },
          ...(isTouchInUse() ? [] : [`${legend.sampleAddress} `]),
          el('b', {}, '85 m'),
        ),
      ],
      isTouchInUse() ? legend.distance : legend.nameAndDistance,
    ),
    ...pair(
      [
        el(
          'span',
          { class: 'badge badge--nearest' },
          isTouchInUse() ? '40 m' : legend.sampleAddress,
        ),
      ],
      legend.nearest,
    ),
    ...(isTouchInUse()
      ? pair([el('span', { class: 'edge-mark' })], legend.edgeMark)
      : pair([legend.map], legend.minimap)),
  );
}

function scoring({ places, goals }: Delivery): HTMLElement {
  const { pointsPerParcel, pointsPerSecondLeft, metresInLanePerPoint, penalties } = SCORE_RULES;
  const { secondsPerOffence } = ROAD_RULES;
  const { parcels, help } = texts();
  const { scoring } = help;
  return el(
    'dl',
    { class: 'pairs' },
    ...pair([String(pointsPerParcel)], scoring.perParcel),
    ...pair([String(pointsPerSecondLeft)], scoring.perSecondLeft),
    ...pair(['1'], scoring.inLane(metresInLanePerPoint)),
    ...pair([`−${penalties.wrongWay}`], scoring.wrongWay(secondsPerOffence)),
    ...pair([`−${penalties.onSidewalk}`], scoring.onSidewalk(secondsPerOffence)),
    ...pair([`−${penalties.collision}`], scoring.collision),
    ...pair([stars(1)], parcels(parcelsForFirstStar(places.deliveries.length))),
    ...pair([stars(2)], scoring.allParcels),
    ...pair([stars(3)], scoring.allParcelsIn(formatClock(goals.threeStarSeconds))),
  );
}

function tips(): HTMLElement {
  return el('ul', {}, ...texts().help.advice.map((tip) => el('li', {}, tip)));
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
