import type Phaser from 'phaser';

export type Point = { x: number; y: number };

export function fillPolygon(
  g: Phaser.GameObjects.Graphics,
  color: number,
  points: readonly Point[],
  alpha = 1,
) {
  g.fillStyle(color, alpha);
  tracePolygon(g, points);
  g.fillPath();
}

/** Fills with smooth edges also in a texture, where only strokes have them. */
export function fillSmoothPolygon(
  g: Phaser.GameObjects.Graphics,
  color: number,
  points: readonly Point[],
) {
  fillPolygon(g, color, points);
  g.lineStyle(1, color, 1);
  tracePolygon(g, points);
  g.strokePath();
}

function tracePolygon(g: Phaser.GameObjects.Graphics, [first, ...rest]: readonly Point[]) {
  g.beginPath();
  if (!first) return;
  g.moveTo(first.x, first.y);
  for (const point of rest) g.lineTo(point.x, point.y);
  g.closePath();
}
