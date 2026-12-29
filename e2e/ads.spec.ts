import { expect, test, type Page } from '@playwright/test';
import { addAds } from './support/adPlugin';
import { CAMPAIGN, startGame } from './support/game';
import { addStore } from './support/storePlugin';

const button = (page: Page, name: string) => page.getByRole('button', { name });
const deliveredIds = (page: Page) => page.evaluate(() => window.__DG__!.getShift()!.deliveredIds);

/** The van takes all the parcels at once, and each is handed over in a moment. */
async function openGameWithShortShifts(page: Page, address?: string): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('delivery-guy:vehicle', '"van"');
    localStorage.setItem('delivery-guy:tuning', '{"game":{"serviceSeconds":0.1}}');
  });
  await startGame(page, address);
}

async function finishShift(page: Page): Promise<void> {
  await page.keyboard.down('ArrowUp');
  await expect.poll(() => page.evaluate(() => window.__DG__!.getShift()!.phase)).toBe('driving');
  await page.keyboard.up('ArrowUp');
  const ids = await page.evaluate(() => window.__DG__!.places!.deliveries.map(({ id }) => id));
  for (const id of ids) {
    await page.evaluate((placeId) => {
      const { col, row } = window.__DG__!.places!.deliveries.find(({ id }) => id === placeId)!;
      window.__DG__!.placeCar({ col, row }, 0);
    }, id);
    await expect.poll(() => deliveredIds(page)).toContain(id);
  }
}

async function playShift(page: Page): Promise<void> {
  await finishShift(page);
  await button(page, 'Jeszcze raz').click();
  await expect.poll(() => deliveredIds(page)).toEqual([]);
}

test('an ad comes after the third shift, and the next one waits until it is closed', async ({
  page,
}) => {
  test.slow();
  await addAds(page);
  await openGameWithShortShifts(page);
  await playShift(page);
  await playShift(page);
  await finishShift(page);
  await button(page, 'Jeszcze raz').click();
  await expect(button(page, 'Zamknij reklamę')).toBeVisible();
  expect(await deliveredIds(page)).not.toEqual([]);
  await button(page, 'Zamknij reklamę').click();
  await expect.poll(() => deliveredIds(page)).toEqual([]);
});

test('an ad also comes on the way to another mission', async ({ page }) => {
  test.slow();
  await addAds(page);
  await openGameWithShortShifts(page, CAMPAIGN);
  await playShift(page);
  await playShift(page);
  await finishShift(page);
  await button(page, 'Misje').click();
  await button(page, 'Pierwszy dzień').click();
  await button(page, 'Zamknij reklamę').click();
  await expect(page.getByRole('region', { name: 'Twoja misja' })).toBeVisible();
});

test('only players with ads can change their consent to them', async ({ page }) => {
  await addAds(page);
  await addStore(page);
  await page.goto('/');
  await button(page, 'Opcje').click();
  await expect(button(page, 'Zgoda na reklamy')).toBeVisible();
  await button(page, 'Wróć').click();

  await button(page, 'Pełna wersja').click();
  await button(page, 'Kup za').click();
  await button(page, 'Wróć').click();
  await button(page, 'Opcje').click();
  await expect(button(page, 'Zgoda na reklamy')).toHaveCount(0);
});
