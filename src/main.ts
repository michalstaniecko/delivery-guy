import Phaser from 'phaser';
import { PAINTWORK_NODES } from './game/car/paintwork';
import { DrivingScene } from './game/scenes/DrivingScene';
import { HudScene } from './game/scenes/HudScene';
import { OnlineScene } from './game/scenes/OnlineScene';
import { promptAudio } from './game/sound/audioContext';
import { codeInAddress, rememberedSeat } from './online/seat';

const isInvited = codeInAddress() !== undefined || rememberedSeat() !== undefined;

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
  backgroundColor: '#16222e',
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  // Smoothed frame times make the car slow down and then race ahead after a longer frame.
  fps: { smoothStep: false },
  audio: promptAudio(),
  render: { renderNodes: PAINTWORK_NODES },
  callbacks: { postBoot: drawWithOneShader },
  // Phaser starts the first one. A link from a friend leads straight to their room.
  scene: isInvited ? [OnlineScene, DrivingScene, HudScene] : [DrivingScene, OnlineScene, HudScene],
});
