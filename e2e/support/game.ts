import type { Page } from '@playwright/test';

interface StartOptions {
  /** Other vehicles get in the way of tests that are not about them, so they stay away. */
  hasTraffic?: boolean;
}

/** A whole shift with every address, whatever the player has reached in the campaign. */
export const FREE_SHIFT = '/?map=zielona-dolina';

export const CAMPAIGN = '/';

/** Opens the game and leaves the start screen, so the car is ready to drive. */
export async function startGame(
  page: Page,
  address = FREE_SHIFT,
  options?: StartOptions,
): Promise<void> {
  await openStartScreen(page, address, options);
  await page.getByRole('button', { name: /Zacznij zmianę|Jedź/ }).click();
}

export async function openStartScreen(
  page: Page,
  address = FREE_SHIFT,
  { hasTraffic = false }: StartOptions = {},
): Promise<void> {
  await page.goto(address);
  await page.waitForFunction(() => window.__DG__ !== undefined);
  if (!hasTraffic) await page.evaluate(() => window.__DG__!.setTrafficDensity(0));
}
