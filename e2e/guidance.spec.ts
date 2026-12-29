import { devices, expect, test, type Page } from '@playwright/test';
import { startGame } from './support/game';

const MAP_WITH_MANY_ADDRESSES = '/?map=zakole';
const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13'];

const readGuidance = (page: Page) => page.evaluate(() => window.__DG__!.getGuidance()!);

test('a minimap replaces the badges of targets out of view', async ({ page }, testInfo) => {
  await startGame(page, MAP_WITH_MANY_ADDRESSES);
  await expect.poll(async () => (await readGuidance(page)).hasMinimap).toBe(true);
  const { targets, badges, edgeMarks } = await readGuidance(page);
  expect(targets).toHaveLength(9);
  expect(edgeMarks).toHaveLength(0);
  expect(badges.map(({ id }) => id)).toEqual(
    targets.filter(({ isInView }) => isInView).map(({ id }) => id),
  );
  await testInfo.attach('minimap', { body: await page.screenshot(), contentType: 'image/png' });
});

test('the minimap leaves the screen while a menu is open', async ({ page }) => {
  await startGame(page, MAP_WITH_MANY_ADDRESSES);
  const minimap = page.locator('canvas.minimap');
  await expect(minimap).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(minimap).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(minimap).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

  test('the edge marks every target out of view and names only the nearest', async ({
    page,
  }, testInfo) => {
    await startGame(page, MAP_WITH_MANY_ADDRESSES);
    // Only the depot is in view from the depot itself.
    await page.evaluate(() => window.__DG__!.placeCar(window.__DG__!.places!.depot, 0));
    await expect.poll(async () => (await readGuidance(page)).edgeMarks.length).toBe(8);
    const { targets, badges, hasMinimap } = await readGuidance(page);
    expect(hasMinimap).toBe(false);
    await expect(page.locator('canvas.minimap')).toBeHidden();
    const named = targets.filter(({ isInView, isNearest }) => isInView || isNearest);
    expect(badges.map(({ id }) => id).sort()).toEqual(named.map(({ id }) => id).sort());
    await testInfo.attach('edge', { body: await page.screenshot(), contentType: 'image/png' });
  });
});
