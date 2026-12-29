import { devices, expect, test, type Page } from '@playwright/test';
import { Fingers, middleOf } from './support/fingers';
import { openStartScreen, startGame } from './support/game';
import { connectPagesAsPhones } from './support/lanPlugin';
import { addStore } from './support/storePlugin';

// Without the browser of the device, as these tests run in Chromium.
const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13'];
const PHONE = { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch };
const SIDEWAYS = devices['iPhone 13 landscape'].viewport;
const HEADING_ALONG_ROWS = (-3 * Math.PI) / 4;

const pedal = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const readPace = async (page: Page) => Math.abs((await readCar(page)).speed);
const readCar = (page: Page) => page.evaluate(() => window.__DG__!.getCar());
const placeOnOpenRoad = (page: Page) =>
  page.evaluate(
    (heading) => window.__DG__!.placeCar({ col: 6, row: 15 }, heading, 150),
    HEADING_ALONG_ROWS,
  );

/** Waits for the car to turn away from where it was put, positive to the left. */
async function readTurn(page: Page): Promise<number> {
  const turned = await page.waitForFunction((from) => {
    const turn = window.__DG__!.getCar().heading - from;
    const signedTurn = Math.atan2(Math.sin(turn), Math.cos(turn));
    return Math.abs(signedTurn) > 0.3 ? { signedTurn } : undefined;
  }, HEADING_ALONG_ROWS);
  return (await turned.jsonValue())!.signedTurn;
}

test('a mouse player sees no touch buttons', async ({ page }) => {
  await startGame(page);
  await expect(pedal(page, 'Gaz')).toBeHidden();
});

test.describe('on a phone', () => {
  test.use(PHONE);

  test('two thumbs accelerate and steer at once, and lifting them lets go', async ({
    page,
  }, testInfo) => {
    await startGame(page);
    const fingers = await Fingers.on(page);
    await fingers.press(1, await middleOf(pedal(page, 'Gaz')));
    await expect.poll(async () => (await readCar(page)).speed).toBeGreaterThan(20);
    await fingers.press(2, await middleOf(pedal(page, 'Skręt w lewo')));
    await placeOnOpenRoad(page);
    expect(await readTurn(page)).toBeGreaterThan(0);
    await testInfo.attach('buttons', { body: await page.screenshot(), contentType: 'image/png' });

    await fingers.lift(1);
    await fingers.lift(2);
    await expect.poll(() => readPace(page)).toBeLessThan(1);
  });

  test('a thumb slides from one steering button to the other', async ({ page }) => {
    await startGame(page);
    const fingers = await Fingers.on(page);
    await fingers.press(1, await middleOf(pedal(page, 'Skręt w lewo')));
    await fingers.slide(1, await middleOf(pedal(page, 'Skręt w prawo')));
    await placeOnOpenRoad(page);
    expect(await readTurn(page)).toBeLessThan(0);
  });

  test('the brake reverses the car once it stands', async ({ page }) => {
    await startGame(page);
    const fingers = await Fingers.on(page);
    await fingers.press(1, await middleOf(pedal(page, 'Hamulec i wsteczny')));
    await expect.poll(async () => (await readCar(page)).speed).toBeLessThan(-10);
  });

  test('a pedal held when the menu opens does not drive on after it closes', async ({ page }) => {
    await startGame(page);
    const fingers = await Fingers.on(page);
    await fingers.press(1, await middleOf(pedal(page, 'Gaz')));
    await expect.poll(async () => (await readCar(page)).speed).toBeGreaterThan(20);
    await page.keyboard.press('Escape');
    await expect(pedal(page, 'Gaz')).toBeHidden();
    await fingers.lift(1);
    await page.getByRole('button', { name: 'Wróć do jazdy' }).tap();
    await expect.poll(() => readPace(page)).toBeLessThan(1);
  });

  test('a small menu button in the corner opens the menu', async ({ page }) => {
    await startGame(page);
    const menuButton = pedal(page, 'Menu');
    const { x, y, width, height } = (await menuButton.boundingBox())!;
    expect(Math.max(x + width, y + height)).toBeLessThanOrEqual(60);
    await menuButton.tap();
    await expect(page.getByRole('button', { name: 'Wróć do jazdy' })).toBeVisible();
  });

  test('the stick from the options turns the car to where it points', async ({
    page,
  }, testInfo) => {
    await openStartScreen(page);
    await page.getByRole('button', { name: 'Opcje' }).tap();
    await page.getByText('Gałka').tap();
    await page.getByRole('button', { name: 'Wróć' }).tap();
    await page.getByRole('button', { name: 'Zacznij zmianę' }).tap();
    await expect(pedal(page, 'Skręt w lewo')).toBeHidden();

    const fingers = await Fingers.on(page);
    await fingers.press(1, { x: 100, y: 540 });
    await fingers.slide(1, { x: 140, y: 540 });
    await placeOnOpenRoad(page);
    // The car faces down and left on the screen, so the way to the right is a turn to its left.
    expect(await readTurn(page)).toBeGreaterThan(0);
    await testInfo.attach('stick', { body: await page.screenshot(), contentType: 'image/png' });
  });

  test('every way to play leaves the goal of the shift in sight', async ({ page, context }) => {
    await connectPagesAsPhones(context);
    await addStore(page);
    // An iPhone 17 without what its status bar and home bar take.
    await page.setViewportSize({ width: 402, height: 778 });
    await openStartScreen(page, '/');
    await expect(page.getByRole('button', { name: 'Pełna wersja' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Graj przez hotspot' })).toBeVisible();

    const goal = (await page.getByText('Do rozwiezienia').locator('..').boundingBox())!;
    const start = (await page.getByRole('button', { name: 'Zacznij zmianę' }).boundingBox())!;
    expect(goal.y + goal.height).toBeLessThanOrEqual(start.y);
  });

  for (const [how, size] of [
    ['upright', PHONE.viewport],
    ['sideways', SIDEWAYS],
  ] as const) {
    test(`the start button is in reach on a phone held ${how}`, async ({ page }) => {
      await page.setViewportSize(size);
      await openStartScreen(page, '/');
      await expect(page.getByRole('button', { name: 'Zacznij zmianę' })).toBeInViewport({
        ratio: 1,
      });
      const panel = page.getByRole('dialog');
      expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    });
  }
});
