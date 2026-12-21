import { expect, test, type Page } from '@playwright/test';
import { footprint } from '../src/core/car/carPhysics';
import type { CarState } from '../src/core/car/types';

async function readCar(page: Page): Promise<CarState> {
  return page.evaluate(() => window.__DG__!.getCar());
}

/** Signed smallest angle from `from` to `to`; positive is counter-clockwise (left). */
function headingDelta(to: number, from: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/**
 * Holds keys until the car reaches a condition. Polling instead of fixed waits keeps
 * the tests stable when a slow (software-rendered) browser runs at a low frame rate.
 */
async function holdUntil(
  page: Page,
  keys: string[],
  reached: (car: CarState) => boolean,
): Promise<CarState> {
  for (const key of keys) await page.keyboard.down(key);
  await expect.poll(async () => reached(await readCar(page)), { timeout: 15_000 }).toBe(true);
  for (const key of keys) await page.keyboard.up(key);
  return readCar(page);
}

async function waitUntilStopped(page: Page): Promise<CarState> {
  await expect
    .poll(async () => Math.abs((await readCar(page)).speed), { timeout: 10_000 })
    .toBeLessThan(1);
  return readCar(page);
}

/** Rough "is anything drawn" check: a blank or single-colour canvas has very few colours. */
async function countDistinctColours(page: Page, png: Buffer): Promise<number> {
  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const probe = document.createElement('canvas');
    probe.width = probe.height = 64;
    const context = probe.getContext('2d')!;
    context.drawImage(image, 0, 0, 64, 64);
    const pixels = context.getImageData(0, 0, 64, 64).data;
    const colours = new Set<number>();
    for (let i = 0; i < pixels.length; i += 4) {
      colours.add((pixels[i]! << 16) | (pixels[i + 1]! << 8) | pixels[i + 2]!);
    }
    return colours.size;
  }, png.toString('base64'));
}

/** Waits until the car stops making progress, e.g. while pressed against a wall. */
async function waitUntilBlocked(page: Page): Promise<void> {
  let previous = { x: Infinity, y: Infinity };
  await expect
    .poll(
      async () => {
        const { position } = await readCar(page);
        const progress = Math.hypot(position.x - previous.x, position.y - previous.y);
        previous = position;
        return progress;
      },
      { timeout: 60_000, intervals: [1000] },
    )
    .toBeLessThan(5);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__DG__ !== undefined);
});

test('shows the map with the pickup at the spawn point', async ({ page }, testInfo) => {
  const car = await readCar(page);
  expect(car.speed).toBe(0);
  expect(await page.evaluate((p) => window.__DG__!.map.isSolidAt(p), car.position)).toBe(false);

  const screenshot = await page.locator('#game canvas').screenshot();
  await testInfo.attach('spawn', { body: screenshot, contentType: 'image/png' });
  expect(await countDistinctColours(page, screenshot)).toBeGreaterThan(20);
});

test('up arrow accelerates the car forward along its heading', async ({ page }) => {
  const start = await readCar(page);
  const moved = await holdUntil(page, ['ArrowUp'], (car) => car.speed > 100);

  const travelled = {
    x: moved.position.x - start.position.x,
    y: moved.position.y - start.position.y,
  };
  const forward = { x: Math.cos(start.heading), y: -Math.sin(start.heading) };
  const distance = Math.hypot(travelled.x, travelled.y);
  const alongHeading = travelled.x * forward.x + travelled.y * forward.y;
  expect(distance).toBeGreaterThan(10);
  expect(alongHeading / distance).toBeGreaterThan(0.99);
});

test('down arrow brakes, then reverses', async ({ page }) => {
  await holdUntil(page, ['ArrowUp'], (car) => car.speed > 80);
  const braking = await holdUntil(page, ['ArrowDown'], (car) => car.speed < -20);
  expect(braking.speed).toBeLessThan(-20);
});

test('left and right arrows steer while driving', async ({ page }) => {
  const start = await readCar(page);
  await holdUntil(page, ['ArrowUp'], (car) => car.speed > 80);
  const turnedLeft = (car: CarState) => headingDelta(car.heading, start.heading) > 0.3;
  const afterLeft = await holdUntil(page, ['ArrowUp', 'ArrowLeft'], turnedLeft);
  const turnedRight = (car: CarState) => headingDelta(car.heading, afterLeft.heading) < -0.3;
  await holdUntil(page, ['ArrowUp', 'ArrowRight'], turnedRight);
});

test('the car stops at the edge of the map without overlapping it', async ({ page }) => {
  // The drive to the edge takes ~7 s of game time, longer on a slow CI browser
  // whose frames are clamped (see CAR_TUNING.maxFrameDt).
  test.setTimeout(90_000);
  const start = await readCar(page);
  await holdUntil(page, ['ArrowUp'], (car) => car.speed > 200);
  await page.keyboard.down('ArrowUp');
  await waitUntilBlocked(page);
  await page.keyboard.up('ArrowUp');

  const car = await waitUntilStopped(page);
  const overlapping = await page.evaluate(
    (points) => points.filter((point) => window.__DG__!.map.isSolidAt(point)),
    footprint(car),
  );
  expect(overlapping).toEqual([]);
  const distanceDriven = Math.hypot(
    car.position.x - start.position.x,
    car.position.y - start.position.y,
  );
  expect(distanceDriven).toBeGreaterThan(1500);
});
