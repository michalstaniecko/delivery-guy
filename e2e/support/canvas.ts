import type { Page } from '@playwright/test';

/** Rough "is anything drawn" check: a blank or single-colour canvas has very few colours. */
export async function countDistinctColours(page: Page, png: Buffer): Promise<number> {
  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const probe = document.createElement('canvas');
    probe.width = probe.height = 64;
    const context = probe.getContext('2d')!;
    context.drawImage(image, 0, 0, 64, 64);
    const pixels = context.getImageData(0, 0, 64, 64).data;
    const colours = new Set<number>();
    for (let i = 0; i < pixels.length; i += 4) {
      colours.add((pixels[i]! << 16) | (pixels[i + 1]! << 8) | pixels[i + 2]!);
    }
    return colours.size;
  }, png.toString('base64'));
}

/**
 * Largest share of a single pixel column or row that is darker than both its neighbours.
 * Isometric scenery has no long upright or level lines, so a high share means a seam.
 */
export async function findStraightSeam(page: Page, png: Buffer): Promise<number> {
  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const { width, height } = image;
    const probe = document.createElement('canvas');
    probe.width = width;
    probe.height = height;
    const context = probe.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    const brightness = (x: number, y: number) => {
      const i = (y * width + x) * 4;
      return (data[i]! + data[i + 1]! + data[i + 2]!) / 3;
    };
    const minContrast = 8;
    const darkInColumn = new Array<number>(width).fill(0);
    const darkInRow = new Array<number>(height).fill(0);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const limit = brightness(x, y) + minContrast;
        if (brightness(x - 1, y) > limit && brightness(x + 1, y) > limit) darkInColumn[x]!++;
        if (brightness(x, y - 1) > limit && brightness(x, y + 1) > limit) darkInRow[y]!++;
      }
    }
    return Math.max(Math.max(...darkInColumn) / height, Math.max(...darkInRow) / width);
  }, png.toString('base64'));
}

/** How many visible pixels are the pure green that the textures of the cars show paintwork in. */
export async function countKeyColour(page: Page, imageUrl: string): Promise<number> {
  return page.evaluate(async (url) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const probe = document.createElement('canvas');
    probe.width = image.width;
    probe.height = image.height;
    const context = probe.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, probe.width, probe.height);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const isVisible = data[i + 3]! > 30;
      if (isVisible && data[i + 1]! - Math.max(data[i]!, data[i + 2]!) > 90) count++;
    }
    return count;
  }, imageUrl);
}

/** How many pixels clearly differ between two images of the same size. */
export async function countChangedPixels(page: Page, before: string, after: string) {
  return page.evaluate(
    async (urls) => {
      const [a, b] = await Promise.all(
        urls.map(async (url) => {
          const image = new Image();
          image.src = url;
          await image.decode();
          const probe = document.createElement('canvas');
          probe.width = image.width;
          probe.height = image.height;
          const context = probe.getContext('2d')!;
          context.drawImage(image, 0, 0);
          return context.getImageData(0, 0, probe.width, probe.height).data;
        }),
      );
      const minChange = 40;
      let count = 0;
      for (let i = 0; i < a!.length; i += 4) {
        const change = [0, 1, 2].reduce((sum, c) => sum + Math.abs(a![i + c]! - b![i + c]!), 0);
        if (change > minChange) count++;
      }
      return count;
    },
    [before, after],
  );
}
