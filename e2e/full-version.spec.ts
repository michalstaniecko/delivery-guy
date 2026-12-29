import { expect, test, type Page } from '@playwright/test';
import { CAMPAIGN, openStartScreen } from './support/game';
import { addStore } from './support/storePlugin';

const button = (page: Page, name: string) => page.getByRole('button', { name });

test('a browser, which has no store, does not offer the full version', async ({ page }) => {
  await openStartScreen(page);
  await expect(button(page, 'Pełna wersja')).toHaveCount(0);
});

test('the player buys the full version once', async ({ page }) => {
  await addStore(page);
  await openStartScreen(page);
  await button(page, 'Pełna wersja').click();
  await button(page, 'Kup za 19,99 zł').click();
  await expect(page.getByText('Masz pełną wersję')).toBeVisible();
  await button(page, 'Wróć').click();
  await expect(button(page, 'Zacznij zmianę')).toBeVisible();
  await expect(button(page, 'Pełna wersja')).toHaveCount(0);
});

test('a cancelled purchase can be tried again', async ({ page }) => {
  await addStore(page, { failure: 'User cancelled' });
  await openStartScreen(page);
  await button(page, 'Pełna wersja').click();
  await button(page, 'Kup za 19,99 zł').click();
  await expect(page.getByText('Zakup anulowany')).toBeVisible();
  await expect(button(page, 'Kup za 19,99 zł')).toBeEnabled();
});

test('a purchase from another phone is known from the start', async ({ page }) => {
  await addStore(page, { owns: true });
  await openStartScreen(page);
  await expect(button(page, 'Pełna wersja')).toHaveCount(0);
});

test('restoring says when there is nothing to restore', async ({ page }) => {
  await addStore(page);
  await openStartScreen(page);
  await button(page, 'Pełna wersja').click();
  await button(page, 'Przywróć zakup').click();
  await expect(page.getByText('nie ma zakupu do przywrócenia')).toBeVisible();
});

test('the full version bought from a bonus mission opens it at once', async ({ page }) => {
  await addStore(page);
  await openStartScreen(page, CAMPAIGN);
  await button(page, 'Misje').click();
  await button(page, 'Dzień targowy').click();
  await button(page, 'Kup za 19,99 zł').click();
  await expect(page.getByText('Masz pełną wersję')).toBeVisible();
  await button(page, 'Wróć').click();
  await button(page, 'Dzień targowy').click();
  await expect(page.getByRole('region', { name: 'Twoja misja' })).toContainText('Dzień targowy');
});
