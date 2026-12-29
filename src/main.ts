import Phaser from 'phaser';
import { prepareAds } from './ads/adBreaks';
import { DrivingScene } from './game/scenes/DrivingScene';
import { HudScene } from './game/scenes/HudScene';
import { OnlineScene } from './game/scenes/OnlineScene';
import { loadLanguage } from './game/playerData';
import { promptAudio } from './game/sound/audioContext';
import { setLanguage } from './i18n/current';
import { codeInAddress, rememberedSeat } from './online/seat';
import { followPurchases } from './store/fullVersion';

setLanguage(loadLanguage());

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

// Whoever has paid is not asked for consent to ads.
void followPurchases().then(prepareAds);

new Phaser.Game({
  // Cars are 3D models, so without WebGL the page says that the game could not start.
  type: Phaser.WEBGL,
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
  callbacks: { postBoot: drawWithOneShader },
  // Phaser starts the first one. A link from a friend leads straight to their room.
  scene: isInvited ? [OnlineScene, DrivingScene, HudScene] : [DrivingScene, OnlineScene, HudScene],
});
