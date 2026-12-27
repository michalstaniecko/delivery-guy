import type { ScreenRect } from '../../core/screenRect';

/** Like `roundRect` of the canvas, which Safari has only since version 16. */
export function traceRoundedRect(
  context: CanvasRenderingContext2D,
  { x, y, width, height }: ScreenRect,
  cornerRadius: number,
): void {
  const radius = Math.min(cornerRadius, width / 2, height / 2);
  const [right, bottom] = [x + width, y + height];
  context.moveTo(x + radius, y);
  context.arcTo(right, y, right, bottom, radius);
  context.arcTo(right, bottom, x, bottom, radius);
  context.arcTo(x, bottom, x, y, radius);
  context.arcTo(x, y, right, y, radius);
  context.closePath();
}
