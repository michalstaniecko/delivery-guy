import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const { width, height } = this.scale;
    this.add
      .text(width / 2, height / 2, 'Delivery Guy', { fontSize: '48px', color: '#f1e4c8' })
      .setOrigin(0.5);
  }
}
