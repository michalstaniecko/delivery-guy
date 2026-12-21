import type Phaser from 'phaser';
import { speedToKmh } from '../../core/car/carPhysics';

const HUD_DEPTH = 10_000_000;
const MARGIN = 16;
const TEXT_STYLE = {
  fontFamily: 'system-ui, sans-serif',
  color: '#f1e4c8',
  stroke: '#1d2a1f',
  strokeThickness: 4,
} as const;

/** Screen-fixed speedometer and controls hint. */
export class SpeedHud {
  private readonly speedText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.speedText = scene.add
      .text(MARGIN, MARGIN, '', { ...TEXT_STYLE, fontSize: '28px' })
      .setScrollFactor(0)
      .setDepth(HUD_DEPTH);
    scene.add
      .text(MARGIN, MARGIN + 38, '↑ gaz   ↓ hamulec / wsteczny   ← → skręt', {
        ...TEXT_STYLE,
        fontSize: '16px',
      })
      .setScrollFactor(0)
      .setDepth(HUD_DEPTH);
  }

  showSpeed(speed: number): void {
    const kmh = Math.round(Math.abs(speedToKmh(speed)));
    this.speedText.setText(`${kmh} km/h${speed < -1 ? '  R' : ''}`);
  }
}
