import { expect, test, type Page } from '@playwright/test';
import { VEHICLES } from '../src/core/car/vehicles';
import { openStartScreen } from './support/game';

const readShift = (page: Page) => page.evaluate(() => window.__DG__!.getShift()!);
const mapCols = (page: Page) => page.evaluate(() => window.__DG__!.map.cols);
const choice = (page: Page, name: RegExp) => page.getByRole('radio', { name });

async function topSpeedAfter(page: Page, milliseconds: number): Promise<number> {
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(milliseconds);
  const { speed } = await page.evaluate(() => window.__DG__!.getCar());
  await page.keyboard.up('ArrowUp');
  return speed;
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
  expect(await topSpeedAfter(page, 2500)).toBeGreaterThan(VEHICLES.pickup.spec.maxForwardSpeed);
});

test('the arrow keys choose a car without leaving the list', async ({ page }) => {
  await openStartScreen(page);
  await choice(page, /Terenowe/).focus();
  await page.keyboard.press('ArrowRight');
  await expect(choice(page, /Dostawcze/)).toBeFocused();
  await expect(choice(page, /Dostawcze/)).toBeChecked();
  await expect.poll(async () => (await readShift(page)).parcelCapacity).toBe(6);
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
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await readShift(page)).phase).toBe('driving');
  await page.waitForTimeout(800);
  await page.keyboard.up('ArrowUp');
  expect((await page.evaluate(() => window.__DG__!.getCar())).speed).toBeGreaterThan(50);
  await testInfo.attach('zakole-drive', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
});
