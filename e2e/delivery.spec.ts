import { expect, test, type Page } from '@playwright/test';
import { startGame } from './support/game';

const HEADING_ALONG_COLS = -Math.PI / 4;
const SHIFT_SECONDS = 180;
const OPEN_ROAD = { col: 30, row: 17 };

const readShift = (page: Page) => page.evaluate(() => window.__DG__!.getShift()!);
const deliveredCount = async (page: Page) => (await readShift(page)).deliveredIds.length;

async function parkAtPlace(page: Page, id: string): Promise<void> {
  await page.evaluate(
    ([placeId, heading]) => {
      const { depot, deliveries } = window.__DG__!.places!;
      const { col, row } = [depot, ...deliveries].find((place) => place.id === placeId)!;
      window.__DG__!.placeCar({ col, row }, heading);
    },
    [id, HEADING_ALONG_COLS] as const,
  );
}

async function deliverTo(page: Page, ids: string[]): Promise<void> {
  for (const id of ids) {
    await parkAtPlace(page, id);
    await expect
      .poll(async () => (await readShift(page)).deliveredIds, { timeout: 15_000 })
      .toContain(id);
  }
}

async function startDriving(page: Page): Promise<void> {
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await readShift(page)).phase).toBe('driving');
  await page.keyboard.up('ArrowUp');
}

test.beforeEach(async ({ page }) => {
  await startGame(page);
});

test('the clock waits until the player drives off', async ({ page }) => {
  await page.waitForTimeout(500);
  expect(await readShift(page)).toMatchObject({
    phase: 'ready',
    secondsLeft: SHIFT_SECONDS,
    parcelsOnBoard: 3,
  });
  await startDriving(page);
  expect((await readShift(page)).secondsLeft).toBeLessThan(SHIFT_SECONDS);
});

test('a whole shift: three parcels, back to the depot, three more, result and restart', async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000);
  const attachScreenshot = async (name: string) =>
    testInfo.attach(name, {
      body: await page.screenshot(),
      contentType: 'image/png',
    });
  await attachScreenshot('start');
  await startDriving(page);

  await deliverTo(page, ['A', 'B', 'C']);
  expect((await readShift(page)).parcelsOnBoard).toBe(0);
  await attachScreenshot('empty-car');

  await parkAtPlace(page, 'M');
  await expect
    .poll(async () => (await readShift(page)).parcelsOnBoard, { timeout: 15_000 })
    .toBe(3);

  await deliverTo(page, ['F', 'E', 'D']);
  expect((await readShift(page)).phase).toBe('finished');
  await attachScreenshot('result');

  await expect(page.getByRole('heading', { name: 'Wszystko dowiezione!' })).toBeVisible();
  await page.getByRole('button', { name: 'Jeszcze raz' }).click();
  await expect.poll(async () => (await readShift(page)).phase).toBe('ready');
  expect(await deliveredCount(page)).toBe(0);
});

test('a half-full car is led to the depot and topped up there', async ({ page }, testInfo) => {
  await startDriving(page);
  await deliverTo(page, ['A']);
  const depotWaypoint = () =>
    page.evaluate(() => window.__DG__!.getWaypoints().find(({ id }) => id === 'M'));
  await expect.poll(depotWaypoint).toMatchObject({ isAtEdge: true, isNearest: false });
  await testInfo.attach('half-full-car', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });

  await parkAtPlace(page, 'M');
  await expect
    .poll(async () => (await readShift(page)).parcelsOnBoard, { timeout: 15_000 })
    .toBe(3);
  await testInfo.attach('topped-up', { body: await page.screenshot(), contentType: 'image/png' });
});

test('R starts the shift over', async ({ page }) => {
  await startDriving(page);
  await deliverTo(page, ['A']);
  await page.evaluate(([tile, heading]) => window.__DG__!.placeCar(tile, heading), [
    OPEN_ROAD,
    HEADING_ALONG_COLS,
  ] as const);
  await page.keyboard.press('r');
  await expect.poll(async () => (await readShift(page)).phase).toBe('ready');
  expect(await deliveredCount(page)).toBe(0);
});
