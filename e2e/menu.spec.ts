import { expect, test, type Page } from '@playwright/test';
import { CAMERA_ZOOM } from '../src/core/settings/settings';
import { openStartScreen, startGame } from './support/game';

const HEADING_ALONG_COLS = -Math.PI / 4;

const shiftPhase = (page: Page) => page.evaluate(() => window.__DG__!.getShift()!.phase);
const secondsLeft = (page: Page) => page.evaluate(() => window.__DG__!.getShift()!.secondsLeft);
const targetsOutOfView = (page: Page) =>
  page.evaluate(
    () => window.__DG__!.getGuidance()!.targets.filter(({ isInView }) => !isInView).length,
  );
const button = (page: Page, name: string) => page.getByRole('button', { name });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });

async function driveOff(page: Page): Promise<void> {
  await page.keyboard.down('ArrowUp');
  await expect.poll(() => shiftPhase(page)).toBe('driving');
  await page.keyboard.up('ArrowUp');
}

test('the car stays parked until the player leaves the start screen', async ({ page }) => {
  await openStartScreen(page);
  await expect(heading(page, 'Delivery Guy')).toBeVisible();
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(300);
  await page.keyboard.up('ArrowUp');
  expect(await shiftPhase(page)).toBe('ready');

  await button(page, 'Zacznij zmianę').click();
  await expect(heading(page, 'Delivery Guy')).toBeHidden();
  await driveOff(page);
});

test('the keyboard alone leads through the help and into the game', async ({ page }) => {
  await openStartScreen(page);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(heading(page, 'Jak grać')).toBeVisible();
  await expect(heading(page, 'Punkty i gwiazdki')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(button(page, 'Zacznij zmianę')).toBeFocused();
  await page.keyboard.press('Space');
  await driveOff(page);
});

test('a pause stops the clock and resumes the same shift', async ({ page }) => {
  await startGame(page);
  await driveOff(page);
  await page.keyboard.press('Escape');
  await expect(heading(page, 'Pauza')).toBeVisible();
  const paused = await secondsLeft(page);
  await page.waitForTimeout(400);
  expect(await secondsLeft(page)).toBe(paused);

  await page.keyboard.press('Escape');
  await expect.poll(() => secondsLeft(page)).toBeLessThan(paused);

  await button(page, 'Menu').click();
  await button(page, 'Ekran startowy').click();
  await expect(button(page, 'Zacznij zmianę')).toBeVisible();
  expect(await shiftPhase(page)).toBe('ready');
});

test('a handbrake still held when a menu opens does not press its button', async ({ page }) => {
  await startGame(page);
  await driveOff(page);
  await page.keyboard.down('Space');
  await page.keyboard.press('Escape');
  await expect(heading(page, 'Pauza')).toBeVisible();
  // Pressing down a key that is already down repeats it, as holding it does.
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await page.waitForTimeout(200);
  await expect(heading(page, 'Pauza')).toBeVisible();

  await page.keyboard.press('Space');
  await expect(heading(page, 'Pauza')).toBeHidden();
});

test('options change the game at once and survive a reload', async ({ page }) => {
  await openStartScreen(page);
  await expect.poll(() => targetsOutOfView(page)).toBeGreaterThan(1);
  await button(page, 'Opcje').click();
  await page.getByText('Najbliższy').click();
  await expect.poll(() => targetsOutOfView(page)).toBe(1);
  await page.getByText('Wyłączone').click();
  await expect.poll(() => targetsOutOfView(page)).toBe(0);
  await page.getByText('Daleko').click();
  await page.getByLabel('Podpowiedź sterowania').uncheck();

  await openStartScreen(page);
  expect(await page.evaluate(() => window.__DG__!.getZoom())).toBe(CAMERA_ZOOM.far);
  await button(page, 'Opcje').click();
  await expect(page.getByLabel('Wyłączone')).toBeChecked();
  await expect(page.getByLabel('Podpowiedź sterowania')).not.toBeChecked();
});

test('the badge of an address in view hangs over it and points down', async ({ page }) => {
  await startGame(page);
  await page.evaluate((carHeading) => {
    const { col, row } = window.__DG__!.places!.deliveries.find(({ id }) => id === 'C')!;
    window.__DG__!.placeCar({ col, row: row + 4 }, carHeading);
  }, HEADING_ALONG_COLS);
  const readBadge = () =>
    page.evaluate(() => window.__DG__!.getGuidance()!.badges.find(({ id }) => id === 'C')!);
  await expect.poll(readBadge).toBeDefined();
  const badge = await readBadge();
  expect(badge.angle).toBeCloseTo(Math.PI / 2);
  expect(badge.isNearest).toBe(true);
});

test('the game works where the browser blocks storage', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
  });
  await openStartScreen(page);
  await button(page, 'Opcje').click();
  await page.getByText('Daleko').click();
  await expect.poll(() => page.evaluate(() => window.__DG__!.getZoom())).toBe(CAMERA_ZOOM.far);
});

test('the full screen option follows what the browser really does', async ({ page }) => {
  await openStartScreen(page);
  await button(page, 'Opcje').click();
  const option = page.getByLabel('Pełny ekran');
  await option.check();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
  await page.evaluate(() => document.exitFullscreen());
  await expect(option).not.toBeChecked();
});
