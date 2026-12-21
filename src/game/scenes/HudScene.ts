import Phaser from 'phaser';

/** Holds the HUD above the driving scene, so the camera's zoom does not resize it. */
export class HudScene extends Phaser.Scene {
  static readonly KEY = 'Hud';

  constructor() {
    super({ key: HudScene.KEY, active: true });
  }
}
