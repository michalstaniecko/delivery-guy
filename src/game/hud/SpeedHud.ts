import type Phaser from 'phaser';
import { speedToKmh } from '../../core/car/carPhysics';
import { HUD_DEPTH, HUD_MARGIN, HUD_TEXT_STYLE } from './hudStyle';

/** Screen-fixed speedometer and controls hint. */
export class SpeedHud {
  private readonly speedText: Phaser.GameObjects.Text;
  private readonly controls: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.speedText = scene.add
      .text(HUD_MARGIN, HUD_MARGIN, '', { ...HUD_TEXT_STYLE, fontSize: '28px' })
      .setScrollFactor(0)
      .setDepth(HUD_DEPTH);
    this.controls = scene.add
      .text(
        HUD_MARGIN,
        HUD_MARGIN + 38,
        '↑ gaz   ↓ hamulec / wsteczny   ← → skręt   Spacja ręczny',
        {
          ...HUD_TEXT_STYLE,
          fontSize: '16px',
        },
      )
      .setScrollFactor(0)
      .setDepth(HUD_DEPTH);
  }

  setSpeedVisible(isVisible: boolean): void {
    this.speedText.setVisible(isVisible);
  }

  setControlsVisible(isVisible: boolean): void {
    this.controls.setVisible(isVisible);
  }

  showSpeed(speed: number): void {
    const kmh = Math.round(Math.abs(speedToKmh(speed)));
    this.speedText.setText(`${kmh} km/h${speed < -1 ? '  R' : ''}`);
  }
}
