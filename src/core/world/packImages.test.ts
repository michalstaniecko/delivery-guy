import { describe, expect, it } from 'vitest';
import { growRect, rectsOverlap } from '../screenRect';
import { packImages } from './packImages';

const GAP = 2;
const MAX_WIDTH = 300;
const images = Array.from({ length: 25 }, (_, index) => ({
  name: `image-${index}`,
  width: 60 + (index % 4) * 20,
  height: 40 + (index % 7) * 25,
}));

describe('packImages', () => {
  const sheet = packImages(images, MAX_WIDTH, GAP);

  it('places every image once, in its own size', () => {
    const byName = new Map(sheet.places.map((place) => [place.name, place]));
    expect(sheet.places).toHaveLength(images.length);
    for (const image of images) expect(byName.get(image.name)).toMatchObject(image);
  });

  it('keeps the gap between images and the edge of the sheet', () => {
    expect(sheet.width).toBeLessThanOrEqual(MAX_WIDTH);
    for (const place of sheet.places) {
      expect(sheet.places.filter((other) => rectsOverlap(growRect(place, GAP), other))).toEqual([
        place,
      ]);
      expect(Math.min(place.x, place.y)).toBeGreaterThanOrEqual(GAP);
      expect(place.x + place.width + GAP).toBeLessThanOrEqual(sheet.width);
      expect(place.y + place.height + GAP).toBeLessThanOrEqual(sheet.height);
    }
  });

  it('widens the sheet for an image wider than the limit', () => {
    const wide = { name: 'wide', width: 500, height: 10 };
    expect(packImages([wide], MAX_WIDTH, GAP).width).toBe(500 + 2 * GAP);
  });
});
