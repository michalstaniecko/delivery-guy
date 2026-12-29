import type Phaser from 'phaser';
import { texts } from '../../i18n/current';

const MARGIN = 16;

/** Tells the player, or the author of a broken map, why there is nothing to play. */
export function showLoadError(scene: Phaser.Scene, mapName: string, error: unknown): void {
  const reason = error instanceof Error ? error.message : String(error);
  scene.add.text(MARGIN, MARGIN, `${texts().common.mapFailed(mapName)}\n${reason}`, {
    fontFamily: 'system-ui, sans-serif',
    fontSize: '20px',
    color: '#f6f4ee',
    wordWrap: { width: scene.scale.width - 2 * MARGIN },
  });
}
