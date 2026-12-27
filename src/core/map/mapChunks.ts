import { growRect, rectsOverlap, type ScreenRect } from '../screenRect';

/**
 * Cuts `bounds` into chunks every `chunkSize`, each grown by `chunkOverlap` on all sides
 * so that no background shows between them at any zoom.
 */
export function splitIntoChunks(
  bounds: ScreenRect,
  chunkSize: number,
  chunkOverlap: number,
): ScreenRect[] {
  const columns = Math.ceil(bounds.width / chunkSize);
  const rows = Math.ceil(bounds.height / chunkSize);
  return Array.from({ length: columns * rows }, (_, index) => {
    const left = (index % columns) * chunkSize;
    const top = Math.floor(index / columns) * chunkSize;
    return growRect(
      {
        x: bounds.x + left,
        y: bounds.y + top,
        width: Math.min(chunkSize, bounds.width - left),
        height: Math.min(chunkSize, bounds.height - top),
      },
      chunkOverlap,
    );
  });
}

/** Items that reach into `area`. */
export function itemsIn<Item extends { area: ScreenRect }>(
  items: readonly Item[],
  area: ScreenRect,
): Item[] {
  return items.filter((item) => rectsOverlap(item.area, area));
}
