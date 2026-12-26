import { expect, test } from '@playwright/test';
import { TRAFFIC_KIND_IDS } from '../src/core/traffic/trafficKinds';

const DIRECTIONS = 128;
const COLUMNS = 16;
/** The shadow is softer than this, and unlike the vehicle it always falls the same way. */
const SOLID_ALPHA = 230;
/** The cab of the excavator is off its middle, so even its right frames do not match exactly. */
const MIRRORED_OVERLAP = 0.8;

/**
 * Vehicles look the same from both sides, so a frame that faces right is the mirror image of the one
 * that faces left. That only works out when the frames are evenly spread over the whole circle.
 */
for (const kind of TRAFFIC_KIND_IDS) {
  test(`every frame of the ${kind} faces its own direction`, async ({ page }) => {
    await page.goto('/');
    const overlaps = await page.evaluate(
      async ({ url, directions, columns, solidAlpha }) => {
        const sheet = new Image();
        sheet.src = url;
        await sheet.decode();
        const size = sheet.width / columns;
        const canvas = document.createElement('canvas');
        canvas.width = sheet.width;
        canvas.height = sheet.height;
        const context = canvas.getContext('2d', { willReadFrequently: true })!;
        context.drawImage(sheet, 0, 0);
        const frames = Array.from({ length: directions }, (_, i) => {
          const left = (i % columns) * size;
          const top = Math.floor(i / columns) * size;
          return context.getImageData(left, top, size, size).data;
        });
        const isSolid = (frame: Uint8ClampedArray, x: number, y: number) =>
          frame[(y * size + x) * 4 + 3]! >= solidAlpha;
        return frames.map((frame, i) => {
          const mirrored = frames[(directions * 1.5 - i) % directions]!;
          let shared = 0;
          let covered = 0;
          for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
              const isHere = isSolid(frame, x, y);
              const isThere = isSolid(mirrored, size - 1 - x, y);
              if (isHere && isThere) shared++;
              if (isHere || isThere) covered++;
            }
          }
          return shared / covered;
        });
      },
      {
        url: `/assets/traffic/${kind}.webp`,
        directions: DIRECTIONS,
        columns: COLUMNS,
        solidAlpha: SOLID_ALPHA,
      },
    );
    expect(overlaps).toHaveLength(DIRECTIONS);
    const wrongFrames = overlaps.flatMap((overlap, i) => (overlap < MIRRORED_OVERLAP ? [i] : []));
    expect(wrongFrames).toEqual([]);
  });
}
