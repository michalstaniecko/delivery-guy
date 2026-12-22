import { expect, test, type Page } from '@playwright/test';
import { VEHICLES } from '../src/core/car/vehicles';
import { openStartScreen } from './support/game';

const readShift = (page: Page) => page.evaluate(() => window.__DG__!.getShift()!);
const mapCols = (page: Page) => page.evaluate(() => window.__DG__!.map.cols);
const choice = (page: Page, name: RegExp) => page.getByRole('radio', { name });

const readSpeed = async (page: Page) => (await page.evaluate(() => window.__DG__!.getCar())).speed;

/** Waits for the speed rather than for a time, as a busy machine runs the game slower. */
async function accelerateBeyond(page: Page, speed: number): Promise<void> {
  await page.keyboard.down('ArrowUp');
  await expect.poll(() => readSpeed(page), { timeout: 30_000 }).toBeGreaterThan(speed);
}

test('the chosen car decides the load and the speed, and survives a reload', async ({
  page,
}, testInfo) => {
  await openStartScreen(page);
  await expect(choice(page, /Terenowe/)).toBeChecked();
  await choice(page, /Sportowe/).check({ force: true });
  await expect.poll(async () => (await readShift(page)).parcelsOnBoard).toBe(2);
  await testInfo.attach('sport', { body: await page.screenshot(), contentType: 'image/png' });

  await openStartScreen(page);
  await expect(choice(page, /Sportowe/)).toBeChecked();
  await page.getByRole('button', { name: 'Zacznij zmianę' }).click();
  await accelerateBeyond(page, VEHICLES.pickup.spec.maxForwardSpeed);
});

test('the arrow keys choose a car without leaving the list', async ({ page }) => {
  await openStartScreen(page);
  await choice(page, /Terenowe/).focus();
  await page.keyboard.press('ArrowRight');
  await expect(choice(page, /Dostawcze/)).toBeFocused();
  await expect(choice(page, /Dostawcze/)).toBeChecked();
  await expect.poll(async () => (await readShift(page)).parcelCapacity).toBe(6);
});

test('a map that fails to load leaves the player on the current one', async ({ page }) => {
  await page.route('**/maps/zakole.json', (route) => route.abort());
  await openStartScreen(page);
  await page.getByText('Zakole').click();
  // Phaser tries a failed download several times before it gives up.
  await expect(choice(page, /Zielona Dolina/)).toBeChecked({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Zacznij zmianę' }).click();
  await accelerateBeyond(page, 50);
  expect(await mapCols(page)).toBe(44);
});

test('another map opens from the menu with one menu, one HUD and the same car', async ({
  page,
}, testInfo) => {
  await openStartScreen(page);
  await choice(page, /Dostawcze/).check({ force: true });
  await page.getByText('Zakole').click();
  await expect.poll(() => mapCols(page)).toBe(80);
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(choice(page, /Zakole/)).toBeChecked();
  await expect(choice(page, /Dostawcze/)).toBeChecked();
  await testInfo.attach('zakole', { body: await page.screenshot(), contentType: 'image/png' });

  await page.getByRole('button', { name: 'Zacznij zmianę' }).click();
  await accelerateBeyond(page, 50);
  expect((await readShift(page)).phase).toBe('driving');
  await testInfo.attach('zakole-drive', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
});
