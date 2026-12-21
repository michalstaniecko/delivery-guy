import type Phaser from 'phaser';

export type Point = { x: number; y: number };

export function fillPolygon(
  g: Phaser.GameObjects.Graphics,
  color: number,
  points: Point[],
  alpha = 1,
) {
  const [first, ...rest] = points;
  if (!first) return;
  g.fillStyle(color, alpha);
  g.beginPath();
  g.moveTo(first.x, first.y);
  for (const point of rest) g.lineTo(point.x, point.y);
  g.closePath();
  g.fillPath();
}

export function diamond(centre: Point, halfWidth: number, halfHeight: number): Point[] {
  return [
    { x: centre.x, y: centre.y - halfHeight },
    { x: centre.x + halfWidth, y: centre.y },
    { x: centre.x, y: centre.y + halfHeight },
    { x: centre.x - halfWidth, y: centre.y },
  ];
}
