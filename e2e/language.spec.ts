import { devices, expect, test, type Page } from '@playwright/test';
import { TEXTS } from '../src/i18n/current';
import { LANGUAGE_CODES } from '../src/i18n/languages';
import { CAMPAIGN, openStartScreen } from './support/game';

// Without the browser of the device, as these tests run in Chromium.
const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13'];
const PHONE = { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch };

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** Followed by the name of the mission. */
const playButton = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name} .*3$`) });
const languageList = (page: Page) => page.getByRole('combobox', { name: /Language/ });

test.describe('on a German device', () => {
  test.use({ locale: 'de-AT' });

  test('the game speaks German from the loading screen to the ride', async ({ page }) => {
    let sendCode = () => {};
    const codeMaySend = new Promise<void>((resolve) => (sendCode = resolve));
    await page.route(/assets\/index-.*\.js/, async (route) => {
      await codeMaySend;
      await route.continue();
    });
    await page.goto(CAMPAIGN, { waitUntil: 'commit' });
    await expect(page.getByText('Spiel wird geladen…')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');

    sendCode();
    await playButton(page, 'Spielen').click();
    await expect(page.getByRole('heading', { name: 'Der erste Tag' })).toBeVisible();
    await button(page, 'Schicht starten').click();
    await expect(button(page, 'Menü (Esc)')).toBeVisible();
  });

  test('a language chosen in the options stays after a reload', async ({ page }) => {
    await openStartScreen(page, CAMPAIGN);
    await button(page, 'Optionen').click();
    await languageList(page).selectOption('Čeština');

    await expect(page.getByRole('heading', { name: 'Možnosti' })).toBeVisible();
    await expect(languageList(page)).toHaveValue('cs');
    await button(page, 'Zpět').click();
    await expect(playButton(page, 'Hrát')).toBeVisible();

    await page.reload();
    await playButton(page, 'Hrát').click();
    await expect(page.getByRole('heading', { name: 'První den' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'cs');
  });

  test('a paused shift offers no other language, as changing it would end the shift', async ({
    page,
  }) => {
    await openStartScreen(page, CAMPAIGN);
    await playButton(page, 'Spielen').click();
    await button(page, 'Schicht starten').click();
    await page.keyboard.press('Escape');
    await button(page, 'Optionen').click();
    await expect(page.getByRole('heading', { name: 'Optionen' })).toBeVisible();
    await expect(languageList(page)).toHaveCount(0);
  });
});

test.describe('on a Japanese device', () => {
  test.use({ locale: 'ja-JP' });

  test('the game falls back to English', async ({ page }) => {
    await openStartScreen(page, CAMPAIGN);
    await playButton(page, 'Play').click();
    await expect(page.getByRole('heading', { name: 'First day' })).toBeVisible();
  });
});

/** Texts wider than the place they have, which would be cut or cover their neighbours. */
const readTextsThatDoNotFit = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.menu *, .touch *')]
      .filter((element) => element.checkVisibility({ visibilityProperty: true }))
      .filter((element) => {
        const isTooWide = element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1;
        return isTooWide || element.getBoundingClientRect().right > window.innerWidth + 1;
      })
      .map((element) => element.textContent),
  );

for (const code of LANGUAGE_CODES) {
  test.describe(`on a phone in ${code}`, () => {
    test.use({ ...PHONE, locale: code });

    test('every screen has room for its texts', async ({ page }) => {
      const { common, start, controls } = TEXTS[code];
      await openStartScreen(page, CAMPAIGN);
      await expect(playButton(page, start.play)).toBeVisible();
      expect(await readTextsThatDoNotFit(page)).toEqual([]);

      for (const screen of [common.options, common.howToPlay, common.missions, common.playOnline]) {
        await button(page, screen).click();
        await expect(page.getByRole('heading', { name: screen, exact: true })).toBeVisible();
        expect(await readTextsThatDoNotFit(page)).toEqual([]);
        await button(page, common.back).click();
      }

      await playButton(page, start.play).click();
      await expect(button(page, start.startShift)).toBeVisible();
      expect(await readTextsThatDoNotFit(page)).toEqual([]);

      await button(page, start.startShift).click();
      await expect(button(page, controls.accelerator)).toBeVisible();
      expect(await readTextsThatDoNotFit(page)).toEqual([]);
    });
  });
}
