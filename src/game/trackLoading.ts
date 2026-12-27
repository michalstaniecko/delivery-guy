import Phaser from 'phaser';
import { LoadingProgress } from '../core/loading/loadingProgress';
import { removeLoadingScreen, showLoadingProgress } from '../ui/loadingScreen';

/** A sprite sheet has hundreds of kilobytes, any other file mostly a few dozen or less. */
const SPRITE_SHEET_WEIGHT = 12;

const fileId = ({ type, key }: Phaser.Loader.File) => `${type}-${key}`;

/**
 * Shows on the loading screen how much of the scene's files has arrived, and removes the screen
 * once the city is drawn. Call it before the scene queues its first file.
 */
export function trackLoading(scene: Phaser.Scene): void {
  const { ADD, FILE_PROGRESS, FILE_LOAD, FILE_LOAD_ERROR } = Phaser.Loader.Events;
  const progress = new LoadingProgress();
  const advance = (file: Phaser.Loader.File, loaded: number) => {
    progress.advance(fileId(file), loaded);
    showLoadingProgress(progress.value);
  };
  // The game starts also without a file that failed, so there is nothing more to wait for.
  const finish = (file: Phaser.Loader.File) => advance(file, 1);

  scene.load.on(ADD, (_key: string, type: string, _loader: unknown, file: Phaser.Loader.File) =>
    progress.add(fileId(file), type === 'spritesheet' ? SPRITE_SHEET_WEIGHT : 1),
  );
  scene.load.on(FILE_PROGRESS, advance);
  scene.load.on(FILE_LOAD, finish);
  scene.load.on(FILE_LOAD_ERROR, finish);
  scene.events.once(Phaser.Scenes.Events.CREATE, () =>
    scene.game.events.once(Phaser.Core.Events.POST_RENDER, removeLoadingScreen),
  );
}
