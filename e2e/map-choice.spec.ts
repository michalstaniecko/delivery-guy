import { expect, test } from '@playwright/test';
import { countDistinctColours } from './support/canvas';

const TINY_MAP = {
  spawn: { col: 1, row: 1, direction: '+col' },
  layout: ['.....', '.###.', '.###.', '.....'],
};

test('a map file may have any name', async ({ page }) => {
  await page.route(`**/maps/${encodeURIComponent('wieś 2')}.json`, (route) =>
    route.fulfill({ json: TINY_MAP }),
  );
  await page.goto('/?map=wieś 2');
  await page.waitForFunction(() => window.__DG__ !== undefined);
  expect(await page.evaluate(() => window.__DG__!.map.cols)).toBe(5);
});

test('an empty map name opens the default map', async ({ page }) => {
  await page.goto('/?map=');
  await page.waitForFunction(() => window.__DG__ !== undefined);
  expect(await page.evaluate(() => window.__DG__!.map.cols)).toBe(44);
});

test('a map that does not exist is reported on screen', async ({ page }, testInfo) => {
  await page.route('**/maps/missing.json', (route) => route.fulfill({ status: 404 }));
  await page.goto('/?map=missing');
  const canvas = page.locator('#game canvas');
  await expect
    .poll(async () => countDistinctColours(page, await canvas.screenshot()), { timeout: 15_000 })
    .toBeGreaterThan(5);
  await testInfo.attach('missing-map', {
    body: await canvas.screenshot({ path: testInfo.outputPath('missing-map.png') }),
    contentType: 'image/png',
  });
  expect(await page.evaluate(() => window.__DG__)).toBeUndefined();
});
