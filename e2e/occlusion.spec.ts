import { expect, test, type Page } from '@playwright/test';
import type { TileCoord } from '../src/core/iso';
import { OCCLUSION_TUNING } from '../src/core/occlusion';

const HEADING_ALONG_COLS = -Math.PI / 4;
const BEHIND_TOWER = { col: 4, row: 4 };
const TOWER = { col: 5, row: 5 };
const OPEN_ROAD = { col: 6, row: 15 };
const BEHIND_TREE = { col: 8, row: 16 };
const TREE = { col: 8, row: 17 };

async function placeCar(page: Page, tile: TileCoord): Promise<void> {
  await page.evaluate(([to, heading]) => window.__DG__!.placeCar(to, heading), [
    tile,
    HEADING_ALONG_COLS,
  ] as const);
}

async function expectAlpha(page: Page, tile: TileCoord, alpha: number): Promise<void> {
  await expect
    .poll(() => page.evaluate((at) => window.__DG__!.getTallObjectAlpha(at), tile))
    .toBeCloseTo(alpha);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?map=level1');
  await page.waitForFunction(() => window.__DG__ !== undefined);
});

test('a building fades while it hides the car and turns solid again afterwards', async ({
  page,
}, testInfo) => {
  await expectAlpha(page, TOWER, 1);

  await placeCar(page, BEHIND_TOWER);
  await expectAlpha(page, TOWER, OCCLUSION_TUNING.fadedAlpha);
  await testInfo.attach('behind-tower', {
    body: await page.locator('#game canvas').screenshot(),
    contentType: 'image/png',
  });

  await placeCar(page, OPEN_ROAD);
  await expectAlpha(page, TOWER, 1);
});

test('a tree fades while it hides the car', async ({ page }) => {
  await expectAlpha(page, TREE, 1);
  await placeCar(page, BEHIND_TREE);
  await expectAlpha(page, TREE, OCCLUSION_TUNING.fadedAlpha);
});
