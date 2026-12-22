import Phaser from 'phaser';
import { DrivingScene } from './game/scenes/DrivingScene';
import { HudScene } from './game/scenes/HudScene';

/**
 * With more textures per draw, Phaser compiles another shader for each number of textures it
 * meets, which froze the game for up to 80 ms at a time in the middle of a drive.
 */
function drawWithOneShader(game: Phaser.Game): void {
  if (game.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
    game.renderer.renderNodes.setMaxParallelTextureUnits(1);
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#1d2a1f',
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  // Smoothed frame times make the car slow down and then race ahead after a longer frame.
  fps: { smoothStep: false },
  callbacks: { postBoot: drawWithOneShader },
  scene: [DrivingScene, HudScene],
});
