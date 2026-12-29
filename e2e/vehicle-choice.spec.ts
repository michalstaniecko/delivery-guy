import { expect, test, type Page } from '@playwright/test';
import { VEHICLES } from '../src/core/car/vehicles';
import { openStartScreen } from './support/game';

const readShift = (page: Page) => page.evaluate(() => window.__DG__!.getShift()!);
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
