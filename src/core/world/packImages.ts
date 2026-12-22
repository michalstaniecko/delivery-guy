import type { ScreenRect } from '../screenRect';

export interface ImageSize {
  name: string;
  width: number;
  height: number;
}

export interface PackedImages {
  width: number;
  height: number;
  places: readonly (ScreenRect & { name: string })[];
}

/** Lays images out on one sheet in rows, tallest first, with `gap` empty pixels around each. */
export function packImages(
  images: readonly ImageSize[],
  maxWidth: number,
  gap: number,
): PackedImages {
  const tallestFirst = [...images].sort((a, b) => b.height - a.height);
  let x = gap;
  let y = gap;
  let rowHeight = 0;
  let sheetWidth = 0;
  const places = tallestFirst.map(({ name, width, height }) => {
    const isRowFull = x > gap && x + width + gap > maxWidth;
    if (isRowFull) {
      x = gap;
      y += rowHeight + gap;
      rowHeight = 0;
    }
    const place = { name, x, y, width, height };
    x += width + gap;
    rowHeight = Math.max(rowHeight, height);
    sheetWidth = Math.max(sheetWidth, x);
    return place;
  });
  return { width: sheetWidth, height: y + rowHeight + gap, places };
}
