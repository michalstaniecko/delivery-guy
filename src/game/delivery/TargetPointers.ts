import type Phaser from 'phaser';
import { pointAtOffscreen, type EdgePointer } from '../../core/delivery/edgePointer';
import { placeCentre, type Place, type Places } from '../../core/delivery/places';
import { tileCenterToWorld, worldToScreen, type Vec2 } from '../../core/iso';
import { HUD_DEPTH, HUD_TEXT_STYLE } from '../hud/hudStyle';
import { DELIVERY_COLOURS } from './deliveryStyle';

/** Room between the pointers and the window's edge, clear of the HUD in the upper corners. */
const INSET = { side: 90, top: 120, bottom: 80 } as const;
const LABEL_DISTANCE = 34;

interface Pointer {
  arrow: Phaser.GameObjects.Triangle;
  label: Phaser.GameObjects.Text;
  target: Vec2;
}

/** Arrows round the edge of the window towards targets that are out of sight. */
export class TargetPointers {
  private readonly pointers: ReadonlyMap<string, Pointer>;

  constructor(
    private readonly scene: Phaser.Scene,
    { depot, deliveries }: Places,
  ) {
    this.pointers = new Map([
      [depot.id, this.createPointer(depot, DELIVERY_COLOURS.depot)],
      ...deliveries.map(
        (place) => [place.id, this.createPointer(place, DELIVERY_COLOURS.address)] as const,
      ),
    ]);
  }

  show(targets: readonly Place[]): void {
    const { worldView } = this.scene.cameras.main;
    const view = {
      x: worldView.x + INSET.side,
      y: worldView.y + INSET.top,
      width: Math.max(1, worldView.width - 2 * INSET.side),
      height: Math.max(1, worldView.height - INSET.top - INSET.bottom),
    };
    for (const [id, pointer] of this.pointers) {
      const isTarget = targets.some((target) => target.id === id);
      const edge = isTarget ? pointAtOffscreen(pointer.target, view) : undefined;
      place(pointer, edge && { ...edge, x: edge.x - worldView.x, y: edge.y - worldView.y });
    }
  }

  private createPointer(target: Place, colour: number): Pointer {
    const arrow = this.scene.add
      .triangle(0, 0, 0, 0, 0, 26, 40, 13, colour)
      .setStrokeStyle(3, DELIVERY_COLOURS.light)
      .setScrollFactor(0)
      .setDepth(HUD_DEPTH);
    const label = this.scene.add
      .text(0, 0, target.name, { ...HUD_TEXT_STYLE, fontSize: '16px' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(HUD_DEPTH);
    return { arrow, label, target: worldToScreen(tileCenterToWorld(placeCentre(target))) };
  }
}

function place({ arrow, label }: Pointer, edge: EdgePointer | undefined): void {
  arrow.setVisible(edge !== undefined);
  label.setVisible(edge !== undefined);
  if (!edge) return;
  arrow.setPosition(edge.x, edge.y).setRotation(edge.angle);
  const isPointingUp = edge.angle < 0;
  label.setPosition(edge.x, edge.y + (isPointingUp ? LABEL_DISTANCE : -LABEL_DISTANCE));
}
