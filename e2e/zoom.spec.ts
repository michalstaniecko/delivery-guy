import { expect, test } from '@playwright/test';
import { findStraightSeam } from './support/canvas';
import { openStartScreen } from './support/game';

/** Seams show only where a border falls between screen pixels, so several views are checked. */
const VIEWS = [
  { col: 16.13, row: 17.37 },
  { col: 18.26, row: 18.74 },
  { col: 20.39, row: 20.11 },
  { col: 24.65, row: 22.85 },
];

/** The usual height, and the greatest one in the developer panel, in percent. */
for (const cameraHeight of [100, 200]) {
  test(`the ground has no seams with the camera at ${cameraHeight}% of its height`, async ({
    page,
  }) => {
    // Four screenshots take over 30 s on a slow CI browser, which draws without a GPU.
    test.setTimeout(90_000);
    await page.addInitScript((height) => {
      const tuning = { game: { cameraHeight: height } };
      localStorage.setItem('delivery-guy:tuning', JSON.stringify(tuning));
    }, cameraHeight);
    await openStartScreen(page);
    await page.getByRole('button', { name: 'Opcje' }).click();
    // Lines of text on the screen would pass for seams.
    await page.getByText('Wyłączone').click();
    await page.getByLabel('Podpowiedź sterowania').uncheck();
    await page.getByRole('button', { name: 'Wróć' }).click();
    await page.getByRole('button', { name: 'Zacznij zmianę' }).click();
    for (const tile of VIEWS) {
      await page.evaluate((to) => window.__DG__!.placeCar(to, 0.3), tile);
      await page.waitForTimeout(1200);
      const view = await page.locator('#game canvas').screenshot({
        style: '.tuning-reminder { visibility: hidden }',
      });
      expect(await findStraightSeam(page, view)).toBeLessThan(0.15);
    }
  });
}
