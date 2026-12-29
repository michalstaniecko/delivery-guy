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

  /** How far the label with this text is from the mark of the target. */
  async function readGapToMark(page: Page, label: RegExp, id: string): Promise<number> {
    const box = (await page
      .locator('.edge-names__name:visible', { hasText: label })
      .boundingBox())!;
    const { x, y } = (await readGuidance(page)).edgeMarks.find((mark) => mark.id === id)!.middle;
    return Math.hypot(box.x + box.width / 2 - x, box.y + box.height / 2 - y);
  }

  test('the edge marks every target out of view, with the distance beside the nearest', async ({
    page,
  }, testInfo) => {
    await startGame(page, MAP_WITH_MANY_ADDRESSES);
    // Only the depot is in view from the depot itself.
    await page.evaluate(() => window.__DG__!.placeCar(window.__DG__!.places!.depot, 0));
    await expect.poll(async () => (await readGuidance(page)).edgeMarks.length).toBe(8);
    const { targets, badges, hasMinimap } = await readGuidance(page);
    expect(hasMinimap).toBe(false);
    await expect(page.locator('canvas.minimap')).toBeHidden();
    expect(badges.map(({ id }) => id)).toEqual(
      targets.filter(({ isInView }) => isInView).map(({ id }) => id),
    );
    const nearest = targets.find(({ isNearest }) => isNearest)!;
    expect(await readGapToMark(page, /^\d+ m$/, nearest.id)).toBeLessThan(25);
    await testInfo.attach('edge', { body: await page.screenshot(), contentType: 'image/png' });
  });

  test('a depot under the buttons has its distance on the edge, not over the city', async ({
    page,
  }, testInfo) => {
    await startGame(page, MAP_WITH_MANY_ADDRESSES);
    const depotId = await page.evaluate(() => {
      const { col, row, id } = window.__DG__!.places!.depot;
      window.__DG__!.placeCar({ col: col - 4, row: row - 4 }, 0);
      return id;
    });
    const isUnderButtons = async () => {
      const { targets } = await readGuidance(page);
      const { y } = targets.find(({ id }) => id === depotId)!.position;
      return y > 540 && y < viewport.height;
    };
    await expect.poll(isUnderButtons).toBe(true);
    await testInfo.attach('depot', { body: await page.screenshot(), contentType: 'image/png' });
    expect((await readGuidance(page)).badges.map(({ id }) => id)).not.toContain(depotId);
    expect(await readGapToMark(page, /^Magazyn \d+ m$/, depotId)).toBeLessThan(25);
  });
});
