import type Phaser from 'phaser';
import type { Vec2 } from '../../core/iso';
import { HUD_DEPTH, HUD_TEXT_STYLE } from '../hud/hudStyle';
import { DELIVERY_COLOURS } from './deliveryStyle';

const RADIUS = 11;

export interface FriendMark {
  position: Vec2;
  colour: number;
  initial: string;
}

/** Discs at the edge of the window towards friends outside it, where there is no minimap. */
export class FriendMarks {
  private readonly discs: Phaser.GameObjects.Graphics;
  private readonly initials: Phaser.GameObjects.Text[] = [];

  constructor(private readonly scene: Phaser.Scene) {
    this.discs = scene.add.graphics().setDepth(HUD_DEPTH - 1);
  }

  show(marks: readonly FriendMark[]): void {
    this.discs.clear().lineStyle(2, DELIVERY_COLOURS.panel, 1);
    marks.forEach(({ position: { x, y }, colour, initial }, i) => {
      this.discs.fillStyle(colour, 1).fillCircle(x, y, RADIUS).strokeCircle(x, y, RADIUS);
      const text = (this.initials[i] ??= this.addInitial());
      if (text.text !== initial) text.setText(initial);
      text.setPosition(x, y).setVisible(true);
    });
    for (const text of this.initials.slice(marks.length)) text.setVisible(false);
  }

  private addInitial(): Phaser.GameObjects.Text {
    return this.scene.add
      .text(0, 0, '', {
        fontFamily: HUD_TEXT_STYLE.fontFamily,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#16222e',
      })
      .setOrigin(0.5)
      .setDepth(HUD_DEPTH - 1);
  }
}
