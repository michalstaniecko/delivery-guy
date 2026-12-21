import Phaser from 'phaser';
import { DrivingScene } from './game/scenes/DrivingScene';
import { HudScene } from './game/scenes/HudScene';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#1d2a1f',
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  scene: [DrivingScene, HudScene],
});
