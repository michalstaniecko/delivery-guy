import type Phaser from 'phaser';
import type { EdgeMark } from '../../core/delivery/edgeMarks';
import type { Vec2 } from '../../core/iso';
import { HUD_DEPTH } from '../hud/hudStyle';
import type { Claimant } from './crewGuidance';
import { DELIVERY_COLOURS } from './deliveryStyle';

const THICKNESS = { nearest: 10, other: 4 } as const;
const OUTLINE = { nearest: 2, other: 1 } as const;

/** Coloured stretches of the window's edge towards targets outside it. */
export class EdgeMarks {
  private readonly graphics: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    private readonly depotId: string,
  ) {
    this.graphics = scene.add.graphics().setDepth(HUD_DEPTH - 1);
  }

  show(marks: readonly EdgeMark[], claims: ReadonlyMap<string, Claimant> = new Map()): void {
    this.graphics.clear();
    for (const { id, isNearest, path } of marks) {
      const rank = isNearest ? 'nearest' : 'other';
      const thickness = THICKNESS[rank];
      const outline = isNearest ? DELIVERY_COLOURS.light : DELIVERY_COLOURS.panel;
      const colour =
        id === this.depotId
          ? DELIVERY_COLOURS.depot
          : (claims.get(id)?.colour ?? DELIVERY_COLOURS.address);
      this.drawStroke(path, thickness + 2 * OUTLINE[rank], outline);
      this.drawStroke(path, thickness, colour);
    }
  }

  private drawStroke(path: readonly Vec2[], thickness: number, colour: number): void {
    this.graphics.lineStyle(thickness, colour, 1).fillStyle(colour, 1);
    const [first, ...rest] = path as [Vec2, ...Vec2[]];
    this.graphics.beginPath().moveTo(first.x, first.y);
    for (const { x, y } of rest) this.graphics.lineTo(x, y);
    this.graphics.strokePath();
    for (const end of [first, path.at(-1)!]) {
      this.graphics.fillCircle(end.x, end.y, thickness / 2);
    }
  }
}
