import type Phaser from 'phaser';

export const HUD_DEPTH = 10_000_000;
export const HUD_MARGIN = 16;
export const HUD_TEXT_STYLE = {
  fontFamily: 'system-ui, sans-serif',
  color: '#f1e4c8',
  stroke: '#1d2a1f',
  strokeThickness: 4,
} as const;

/** Phaser redraws a text and uploads it to the GPU on every `setColor`, even to the same colour. */
export function recolourText(text: Phaser.GameObjects.Text, colour: string): void {
  if (text.style.color !== colour) text.setColor(colour);
}
