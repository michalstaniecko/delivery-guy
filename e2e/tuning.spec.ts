import { expect, test, type Page } from '@playwright/test';
import { kmhToSpeed } from '../src/core/car/carPhysics';
import { CAMERA_ZOOM } from '../src/core/settings/settings';
import { openStartScreen, startGame } from './support/game';

const HEADING_ALONG_COLS = -Math.PI / 4;
const panel = (page: Page) => page.getByRole('complementary', { name: 'Panel dewelopera' });
const field = (page: Page, name: string) => panel(page).getByRole('spinbutton', { name });
const readSpeed = (page: Page) => page.evaluate(() => window.__DG__!.getCar().speed);
const reminder = (page: Page) => page.getByRole('button', { name: /Zmienione wartości/ });

async function setField(page: Page, name: string, value: number): Promise<void> {
  await field(page, name).fill(String(value));
  await field(page, name).press('Enter');
}

test('stays out of the way until it is opened', async ({ page }) => {
  await openStartScreen(page);
  await expect(panel(page)).toBeHidden();
  await expect(reminder(page)).toBeHidden();
  await page.getByRole('button', { name: 'Opcje' }).click();
  await page.getByRole('button', { name: 'Panel dewelopera' }).click();
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press('t');
  await expect(panel(page)).toBeHidden();
});

test('a new top speed works at once, and the arrows still drive', async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  await startGame(page);
  await page.keyboard.press('t');
  await setField(page, 'Prędkość maksymalna', 30);
  await page.evaluate(
    (heading) => window.__DG__!.placeCar({ col: 5, row: 16 }, heading),
    HEADING_ALONG_COLS,
  );
  await page.keyboard.down('ArrowUp');
  const slow = kmhToSpeed(30);
  await expect.poll(() => readSpeed(page), { timeout: 20_000 }).toBeCloseTo(slow, 0);

  await panel(page).getByRole('slider', { name: 'Prędkość maksymalna' }).fill('150');
  await expect.poll(() => readSpeed(page), { timeout: 20_000 }).toBeGreaterThan(slow * 2);
  await expect(field(page, 'Prędkość maksymalna')).toHaveValue('150');
  await testInfo.attach('panel', { body: await page.screenshot(), contentType: 'image/png' });
});

test('changes survive a reload, can be copied and can be undone', async ({ page, context }) => {
  // Two page loads and many clicks take over 30 s on a slow CI browser.
  test.setTimeout(60_000);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await startGame(page);
  await page.keyboard.press('t');
  await setField(page, 'Tempo jazdy', 1.4);

  await startGame(page);
  await expect(panel(page)).toBeHidden();
  await reminder(page).click();
  await expect(field(page, 'Tempo jazdy')).toHaveValue('1.4');
  await page.getByRole('button', { name: 'Kopiuj zmiany' }).click();
  await expect(page.getByRole('button', { name: 'Skopiowane' })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('Tempo jazdy 1.4');

  await page.getByRole('button', { name: 'Przywróć domyślne', exact: true }).click();
  await expect(field(page, 'Tempo jazdy')).toHaveValue('1');
  await page.keyboard.press('t');
  await expect(reminder(page)).toBeHidden();
});

test('a shift that has not started takes the new load', async ({ page }) => {
  await startGame(page);
  await page.keyboard.press('t');
  await setField(page, 'Ładowność', 5);
  expect(await page.evaluate(() => window.__DG__!.getShift()!.parcelsOnBoard)).toBe(5);
});

test('the camera moves back at speed and returns when the car stops', async ({ page }) => {
  test.setTimeout(60_000);
  await startGame(page);
  const readZoom = () => page.evaluate(() => window.__DG__!.getZoom());
  expect(await readZoom()).toBe(CAMERA_ZOOM.normal);
  await page.evaluate(
    (heading) => window.__DG__!.placeCar({ col: 5, row: 16 }, heading, 400),
    HEADING_ALONG_COLS,
  );
  await expect.poll(readZoom).toBeLessThan(CAMERA_ZOOM.normal * 0.97);
  await expect.poll(readZoom, { timeout: 30_000 }).toBeCloseTo(CAMERA_ZOOM.normal, 2);
});
