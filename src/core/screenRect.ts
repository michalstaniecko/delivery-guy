/** Axis-aligned rectangle in screen space (see `core/iso`), in pixels. */
export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function growRect({ x, y, width, height }: ScreenRect, margin: number): ScreenRect {
  return {
    x: x - margin,
    y: y - margin,
    width: width + 2 * margin,
    height: height + 2 * margin,
  };
}

export function rectContains(rect: ScreenRect, x: number, y: number): boolean {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

export function rectsOverlap(a: ScreenRect, b: ScreenRect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}
