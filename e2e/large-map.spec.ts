import { expect, test } from '@playwright/test';
import type { LevelFile } from '../src/core/map/level';
import { countDistinctColours } from './support/canvas';

/** Drawn as one texture it would be 12 800 px wide, more than many GPUs allow. */
const SIZE = 100;
const FAR_CORNER = { col: 92, row: 92 };

/** A grid of two-tile-wide roads around blocks of houses and trees. */
function createLargeMap(): LevelFile {
  const isRoad = (index: number) => index % 12 === 8 || index % 12 === 9;
  const layout = Array.from({ length: SIZE }, (_, row) =>
    Array.from({ length: SIZE }, (_, col) => {
      if (isRoad(col) || isRoad(row)) return '#';
      if (isRoad(col + 1) || isRoad(col - 1) || isRoad(row + 1) || isRoad(row - 1)) return ':';
      return '1.T2.3T4'[(col * 3 + row * 5) % 8]!;
    }).join(''),
  );
  return { spawn: { col: 8, row: 9, direction: '+col' }, layout };
}

test('a map much larger than the first level is drawn all the way to its far corner', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/assets/world/maps/large.json', (route) =>
    route.fulfill({ json: createLargeMap() }),
  );
  await page.goto('/?map=large');
  await page.waitForFunction(() => window.__DG__ !== undefined);

  await page.evaluate((tile) => window.__DG__!.placeCar(tile, 0), FAR_CORNER);
  const canvas = page.locator('#game canvas');
  await expect
    .poll(async () => countDistinctColours(page, await canvas.screenshot()), { timeout: 20_000 })
    .toBeGreaterThan(100);
  await testInfo.attach('far-corner', {
    body: await canvas.screenshot(),
    contentType: 'image/png',
  });
  expect(errors).toEqual([]);
});
