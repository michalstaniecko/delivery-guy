import Phaser from 'phaser';
import type { Place } from '../../core/delivery/places';
import { tileCenterToWorld, worldToScreen } from '../../core/iso';
import { HUD_DEPTH, HUD_TEXT_STYLE } from '../hud/hudStyle';
import { GROUND_DEPTH } from '../world/depth';
import { DELIVERY_COLOURS } from './deliveryStyle';

/** What a place means to the player now; also names its colour. */
export type MarkerStatus = 'depot' | 'address' | 'served' | 'idle';

const FILL_ALPHA = { depot: 0.55, address: 0.55, served: 0.35, idle: 0.25 } as const;
const LABEL_GAP = 6;

/** The painted stopping area of a place. Targets are named by their `TargetBadge` instead. */
export class PlaceMarker {
  private readonly area: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly corners: Phaser.Math.Vector2[];
  private status: MarkerStatus | undefined;

  constructor(
    scene: Phaser.Scene,
    readonly place: Place,
  ) {
    this.corners = outlineOnScreen(place);
    this.area = scene.add.graphics().setDepth(GROUND_DEPTH + 1);
    const top = this.corners[0]!;
    this.label = scene.add
      .text(top.x, top.y - LABEL_GAP, '', { ...HUD_TEXT_STYLE, fontSize: '18px' })
      .setOrigin(0.5, 1)
      .setDepth(HUD_DEPTH - 2);
  }

  show(status: MarkerStatus): void {
    if (status === this.status) return;
    this.status = status;
    const colour = DELIVERY_COLOURS[status];
    this.area
      .clear()
      .fillStyle(colour, FILL_ALPHA[status])
      .fillPoints(this.corners, true)
      .lineStyle(5, status === 'idle' ? colour : DELIVERY_COLOURS.light, 0.9)
      .strokePoints(this.corners, true);
    this.label
      .setText(status === 'served' ? `${this.place.name}: gotowe` : this.place.name)
      .setVisible(status === 'served' || status === 'idle');
  }
}

/** Corners from the top one, clockwise. */
function outlineOnScreen({ col, row, cols, rows }: Place): Phaser.Math.Vector2[] {
  const left = col - 0.5;
  const top = row - 0.5;
  return [
    { col: left, row: top },
    { col: left + cols, row: top },
    { col: left + cols, row: top + rows },
    { col: left, row: top + rows },
  ].map((corner) => {
    const { x, y } = worldToScreen(tileCenterToWorld(corner));
    return new Phaser.Math.Vector2(x, y);
  });
}
