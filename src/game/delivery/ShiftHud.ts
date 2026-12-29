import type Phaser from 'phaser';
import { formatClock } from '../../core/delivery/clock';
import { BriefHint } from '../../core/hud/briefHint';
import type { HudLayout } from '../../core/hud/hudLayout';
import type { Places } from '../../core/delivery/places';
import { canLoadParcels, type ShiftState } from '../../core/delivery/shift';
import { HUD_DEPTH, HUD_TEXT_STYLE, recolourText, resizeText } from '../hud/hudStyle';
import { DELIVERY_COLOURS } from './deliveryStyle';

/** Sizes of the corner, and how far below its top each line starts. */
const CORNER = {
  normal: {
    clockSize: 40,
    lineSize: 18,
    deliveriesTop: 44,
    parcelsTop: 74,
    pointsTop: 104,
    parcel: 22,
    gap: 6,
  },
  withTouchButtons: {
    clockSize: 28,
    lineSize: 15,
    deliveriesTop: 29,
    parcelsTop: 32,
    pointsTop: 50,
    parcel: 14,
    gap: 4,
  },
} as const;
const COUNT_GAP = 8;
const OBJECTIVE_PADDING = { x: 16, y: 8 } as const;
const OBJECTIVE_BACKGROUND = 'rgba(22, 34, 46, 0.85)';
const LAST_SECONDS = 30;
const LAST_SECONDS_COLOUR = '#ff8f7a';

interface Collisions {
  count: number;
  /** Undefined unless the parcels are fragile. */
  limit: number | undefined;
}

/**
 * Clock, points, parcels on board and deliveries in the upper right corner, and what to do next.
 * With touch buttons on the screen it takes less room: the points wait for the result, and what
 * to do next shows only when it changes.
 */
export class ShiftHud {
  private readonly clock: Phaser.GameObjects.Text;
  private readonly deliveries: Phaser.GameObjects.Text;
  private readonly points: Phaser.GameObjects.Text;
  private readonly objective: Phaser.GameObjects.Text;
  private readonly parcels: Phaser.GameObjects.Graphics;
  private readonly briefObjective = new BriefHint();

  constructor(scene: Phaser.Scene) {
    const text = (size: number, originX: number, originY: number) =>
      scene.add
        .text(0, 0, '', { ...HUD_TEXT_STYLE, fontSize: `${size}px` })
        .setOrigin(originX, originY)
        .setScrollFactor(0)
        .setDepth(HUD_DEPTH);
    this.clock = text(CORNER.normal.clockSize, 1, 0);
    this.deliveries = text(CORNER.normal.lineSize, 1, 0);
    this.points = text(CORNER.normal.lineSize, 1, 0);
    this.objective = text(20, 0.5, 1)
      .setBackgroundColor(OBJECTIVE_BACKGROUND)
      .setPadding(OBJECTIVE_PADDING)
      .setAlign('center');
    this.parcels = scene.add.graphics().setScrollFactor(0).setDepth(HUD_DEPTH);
  }

  show(
    shift: ShiftState,
    points: number,
    collisions: Collisions,
    places: Places,
    { clock, objective }: Pick<HudLayout, 'clock' | 'objective'>,
    hasTouchButtons: boolean,
    dt: number,
  ): void {
    const corner = hasTouchButtons ? CORNER.withTouchButtons : CORNER.normal;
    const { right, top } = clock;
    resizeText(this.clock, corner.clockSize);
    resizeText(this.deliveries, corner.lineSize);
    this.clock.setPosition(right, top - 6).setText(formatClock(Math.ceil(shift.secondsLeft)));
    recolourText(
      this.clock,
      shift.secondsLeft <= LAST_SECONDS ? LAST_SECONDS_COLOUR : HUD_TEXT_STYLE.color,
    );
    const delivered = shift.deliveredIds.length;
    const total = places.deliveries.length;
    const parcelsWidth = shift.parcelCapacity * (corner.parcel + corner.gap) - corner.gap;
    this.deliveries
      .setPosition(
        hasTouchButtons ? right - parcelsWidth - COUNT_GAP : right,
        top + corner.deliveriesTop,
      )
      .setText(hasTouchButtons ? `${delivered}/${total}` : `Dostawy: ${delivered} z ${total}`);
    this.drawParcels(shift, right - parcelsWidth, top + corner.parcelsTop, corner);
    this.points
      .setPosition(right, top + corner.pointsTop)
      .setText(pointsText(points, collisions, hasTouchButtons));
    resizeText(this.points, corner.lineSize);
    this.fitObjective(objective.maxWidth, hasTouchButtons);
    const text = this.currentObjective(shift, places, hasTouchButtons, dt);
    this.objective
      .setPosition(objective.x, objective.bottom)
      .setVisible(text !== undefined)
      .setText(text ?? '');
  }

  private currentObjective(
    shift: ShiftState,
    places: Places,
    hasTouchButtons: boolean,
    dt: number,
  ): string | undefined {
    if (shift.phase === 'finished') return undefined;
    const text = objectiveText(shift, places, hasTouchButtons);
    if (shift.phase === 'ready') this.briefObjective.forget();
    if (!hasTouchButtons || shift.phase === 'ready') return text;
    // The bar over the car already shows that parcels are changing hands.
    return this.briefObjective.show(shift.service ? undefined : text, dt);
  }

  /** Like recolouring, wrapping redraws the text even when nothing changes. */
  private fitObjective(maxWidth: number, isSmall: boolean): void {
    const wrapWidth = maxWidth - 2 * OBJECTIVE_PADDING.x;
    const { style } = this.objective;
    if (style.wordWrapWidth !== wrapWidth) this.objective.setWordWrapWidth(wrapWidth);
    resizeText(this.objective, isSmall ? 15 : 20);
  }

  private drawParcels(
    { parcelCapacity, parcelsOnBoard }: ShiftState,
    left: number,
    y: number,
    { parcel: size, gap }: { parcel: number; gap: number },
  ): void {
    this.parcels.clear();
    for (let slot = 0; slot < parcelCapacity; slot++) {
      const x = left + slot * (size + gap);
      const isLoaded = slot < parcelsOnBoard;
      this.parcels
        .fillStyle(isLoaded ? DELIVERY_COLOURS.parcel : DELIVERY_COLOURS.panel, isLoaded ? 1 : 0.5)
        .fillRect(x, y, size, size)
        .lineStyle(2, DELIVERY_COLOURS.light, 0.9)
        .strokeRect(x, y, size, size);
    }
  }
}

function pointsText(
  points: number,
  { count, limit }: Collisions,
  hasTouchButtons: boolean,
): string {
  const fragile = limit === undefined ? [] : [`Stłuczki: ${count} (limit ${limit})`];
  return [...fragile, ...(hasTouchButtons ? [] : [`Punkty: ${points}`])].join(' · ');
}

function objectiveText(shift: ShiftState, places: Places, hasTouchButtons: boolean): string {
  const { phase, service, parcelsOnBoard } = shift;
  if (phase === 'ready') {
    const gas = hasTouchButtons ? 'Gaz' : '↑';
    return `Naciśnij ${gas}, żeby ruszyć. Zegar ruszy razem z autem`;
  }
  if (service)
    return service.placeId === places.depot.id ? 'Ładowanie paczek…' : 'Oddajesz paczkę…';
  if (parcelsOnBoard === 0) return 'Auto puste. Wróć do magazynu po paczki';
  const canLoad = canLoadParcels(shift, places);
  if (hasTouchButtons) {
    return canLoad ? 'Oddaj paczkę albo dobierz w magazynie' : 'Zatrzymaj się na różowym polu';
  }
  return canLoad
    ? 'Oddaj paczkę na różowym polu albo dobierz paczki w magazynie'
    : 'Zatrzymaj się na różowym polu, żeby oddać paczkę';
}
