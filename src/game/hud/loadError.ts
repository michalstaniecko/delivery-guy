import type Phaser from 'phaser';

const MARGIN = 16;

/** Tells the player, or the author of a broken map, why there is nothing to play. */
export function showLoadError(scene: Phaser.Scene, mapName: string, error: unknown): void {
  const reason = error instanceof Error ? error.message : String(error);
  scene.add.text(MARGIN, MARGIN, `Nie udało się wczytać mapy „${mapName}”.\n${reason}`, {
    fontFamily: 'system-ui, sans-serif',
    fontSize: '20px',
    color: '#f1e4c8',
    wordWrap: { width: scene.scale.width - 2 * MARGIN },
  });
}
