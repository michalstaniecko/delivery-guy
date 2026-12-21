import type { Page } from '@playwright/test';

/** Opens the game and leaves the start screen, so the car is ready to drive. */
export async function startGame(page: Page, address = '/'): Promise<void> {
  await openStartScreen(page, address);
  await page.getByRole('button', { name: /Zacznij zmianę|Jedź/ }).click();
}

export async function openStartScreen(page: Page, address = '/'): Promise<void> {
  await page.goto(address);
  await page.waitForFunction(() => window.__DG__ !== undefined);
}
