import type Phaser from 'phaser';
import { formatClock } from '../../core/delivery/clock';
import type { HudLayout } from '../../core/hud/hudLayout';
import type { Places } from '../../core/delivery/places';
import { canLoadParcels, type ShiftState } from '../../core/delivery/shift';
import { HUD_DEPTH, HUD_MARGIN, HUD_TEXT_STYLE, recolourText } from '../hud/hudStyle';
import { DELIVERY_COLOURS } from './deliveryStyle';

const PARCEL_SIZE = 22;
const PARCEL_GAP = 6;
const OBJECTIVE_PADDING = { x: 16, y: 8 } as const;
const OBJECTIVE_BACKGROUND = 'rgba(29, 42, 31, 0.85)';
const LAST_SECONDS = 30;
const LAST_SECONDS_COLOUR = '#ff8f7a';

/** Clock, points, parcels on board and deliveries in the upper right corner, and what to do next. */
export class ShiftHud {
  private readonly clock: Phaser.GameObjects.Text;
  private readonly deliveries: Phaser.GameObjects.Text;
  private readonly points: Phaser.GameObjects.Text;
  private readonly objective: Phaser.GameObjects.Text;
  private readonly parcels: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene) {
    const text = (size: number, originX: number, originY: number) =>
      scene.add
        .text(0, 0, '', { ...HUD_TEXT_STYLE, fontSize: `${size}px` })
        .setOrigin(originX, originY)
        .setScrollFactor(0)
        .setDepth(HUD_DEPTH);
    this.clock = text(40, 1, 0);
    this.deliveries = text(18, 1, 0);
    this.points = text(18, 1, 0);
    this.objective = text(20, 0.5, 1)
      .setBackgroundColor(OBJECTIVE_BACKGROUND)
      .setPadding(OBJECTIVE_PADDING)
      .setAlign('center');
    this.parcels = scene.add.graphics().setScrollFactor(0).setDepth(HUD_DEPTH);
  }

  show(
    shift: ShiftState,
    points: number,
    places: Places,
    objective: HudLayout['objective'],
    hasTouchButtons: boolean,
  ): void {
    const { width } = this.scene.scale;
    const right = width - HUD_MARGIN;
    this.clock
      .setPosition(right, HUD_MARGIN - 6)
      .setText(formatClock(Math.ceil(shift.secondsLeft)));
    recolourText(
      this.clock,
      shift.secondsLeft <= LAST_SECONDS ? LAST_SECONDS_COLOUR : HUD_TEXT_STYLE.color,
    );
    this.deliveries
      .setPosition(right, HUD_MARGIN + 44)
      .setText(`Dostawy: ${shift.deliveredIds.length} z ${places.deliveries.length}`);
    this.drawParcels(shift, right, HUD_MARGIN + 74);
    this.points.setPosition(right, HUD_MARGIN + 104).setText(`Punkty: ${points}`);
    this.fitObjective(objective.maxWidth, hasTouchButtons);
    this.objective
      .setPosition(objective.x, objective.bottom)
      .setVisible(shift.phase !== 'finished')
      .setText(objectiveText(shift, places, hasTouchButtons));
  }

  /** Like recolouring, each of these redraws the text even when nothing changes. */
  private fitObjective(maxWidth: number, isSmall: boolean): void {
    const wrapWidth = maxWidth - 2 * OBJECTIVE_PADDING.x;
    const { style } = this.objective;
    if (style.wordWrapWidth !== wrapWidth) this.objective.setWordWrapWidth(wrapWidth);
    const size = `${isSmall ? 16 : 20}px`;
    if (style.fontSize !== size) this.objective.setFontSize(size);
  }

  private drawParcels(
    { parcelCapacity, parcelsOnBoard }: ShiftState,
    right: number,
    y: number,
  ): void {
    this.parcels.clear();
    for (let slot = 0; slot < parcelCapacity; slot++) {
      const slotsFromRight = parcelCapacity - slot;
      const x = right - slotsFromRight * (PARCEL_SIZE + PARCEL_GAP) + PARCEL_GAP;
      const isLoaded = slot < parcelsOnBoard;
      this.parcels
        .fillStyle(isLoaded ? DELIVERY_COLOURS.parcel : DELIVERY_COLOURS.panel, isLoaded ? 1 : 0.5)
        .fillRect(x, y, PARCEL_SIZE, PARCEL_SIZE)
        .lineStyle(2, DELIVERY_COLOURS.light, 0.9)
        .strokeRect(x, y, PARCEL_SIZE, PARCEL_SIZE);
    }
  }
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
  return canLoadParcels(shift, places)
    ? 'Oddaj paczkę na różowym polu albo dobierz paczki w magazynie'
    : 'Zatrzymaj się na różowym polu, żeby oddać paczkę';
}
