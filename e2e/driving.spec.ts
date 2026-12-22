import { expect, test, type Page } from '@playwright/test';
import { carCorners } from '../src/core/car/carBody';
import { PICKUP } from '../src/core/car/carSpec';
import type { CarState } from '../src/core/car/types';
import { countDistinctColours } from './support/canvas';
import { startGame } from './support/game';

const HEADING_ALONG_COLS = -Math.PI / 4;
const HEADING_ALONG_ROWS = (-3 * Math.PI) / 4;

async function readCar(page: Page): Promise<CarState> {
  return page.evaluate(() => window.__DG__!.getCar());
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
  await startGame(page, '/?map=level1');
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

for (const { arrow, side } of [
  { arrow: 'ArrowLeft', side: 1 },
  { arrow: 'ArrowRight', side: -1 },
]) {
  test(`${arrow} steers while driving`, async ({ page }) => {
    const { heading } = await readCar(page);
    await page.keyboard.down('ArrowUp');
    await page.keyboard.down(arrow);
    // Already moving on an open road, as a slow browser reacts only after the car hits a wall.
    await page.evaluate((to) => window.__DG__!.placeCar({ col: 6, row: 15 }, to, 150), heading);
    const turned = await page.waitForFunction((from) => {
      const turn = window.__DG__!.getCar().heading - from;
      const signedTurn = Math.atan2(Math.sin(turn), Math.cos(turn));
      return Math.abs(signedTurn) > 0.3 ? { signedTurn } : undefined;
    }, heading);
    expect(Math.sign((await turned.jsonValue())!.signedTurn)).toBe(side);
  });
}

test('the car stops at the edge of the map without overlapping it', async ({ page }) => {
  // The drive to the edge takes ~7 s of game time, longer on a slow CI browser
  // whose frames are clamped (see SIMULATION.maxFrameDt).
  test.setTimeout(90_000);
  const start = await readCar(page);
  await holdUntil(page, ['ArrowUp'], (car) => car.speed > 200);
  await page.keyboard.down('ArrowUp');
  await waitUntilBlocked(page);
  await page.keyboard.up('ArrowUp');

  const car = await waitUntilStopped(page);
  const overlapping = await page.evaluate(
    (points) => points.filter((point) => window.__DG__!.map.isSolidAt(point)),
    carCorners(car, PICKUP),
  );
  expect(overlapping).toEqual([]);
  const distanceDriven = Math.hypot(
    car.position.x - start.position.x,
    car.position.y - start.position.y,
  );
  expect(distanceDriven).toBeGreaterThan(1500);
});

test('a sharp turn at top speed makes the car slide', async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  await startGame(page);
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('ArrowRight');
  await page.evaluate(
    ([heading, speed]) => window.__DG__!.placeCar({ col: 5, row: 15 }, heading, speed),
    [HEADING_ALONG_COLS, PICKUP.maxForwardSpeed] as const,
  );
  const slide = await page.waitForFunction(() => {
    const car = window.__DG__!.getCar();
    return car.sideSpeed > 50 ? car : undefined;
  });
  const car = await slide.jsonValue();
  await testInfo.attach('slide', { body: await page.screenshot(), contentType: 'image/png' });
  expect(car!.spin).toBeLessThan(0);
});

test('space pulls the handbrake, which throws the tail out in a bend', async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  await startGame(page);
  for (const key of ['ArrowUp', 'ArrowRight', 'Space']) await page.keyboard.down(key);
  await page.evaluate(
    ([heading, speed]) => window.__DG__!.placeCar({ col: 5, row: 15 }, heading, speed),
    [HEADING_ALONG_COLS, PICKUP.maxForwardSpeed * 0.75] as const,
  );
  // Without the handbrake this bend, taken at this speed, stays under 20 degrees.
  await page.waitForFunction(() => {
    const { speed, sideSpeed } = window.__DG__!.getCar();
    return Math.atan2(sideSpeed, speed) > Math.PI / 6;
  });
  await testInfo.attach('handbrake', { body: await page.screenshot(), contentType: 'image/png' });

  await page.keyboard.up('ArrowRight');
  // Throttle alone cannot move the car again until the handbrake is released.
  await expect.poll(async () => Math.abs((await readCar(page)).speed)).toBeLessThan(1);
  await page.keyboard.up('Space');
  await expect.poll(async () => (await readCar(page)).speed).toBeGreaterThan(50);
});

test('hitting a building head-on throws the car back', async ({ page }) => {
  test.setTimeout(60_000);
  await startGame(page);
  await page.evaluate(
    ([heading, speed]) => window.__DG__!.placeCar({ col: 8, row: 3 }, heading, speed),
    [HEADING_ALONG_ROWS, PICKUP.maxForwardSpeed] as const,
  );
  await page.waitForFunction(() => window.__DG__!.getCar().speed < -10);
  const overlapping = await page.evaluate(
    (points) => points.filter((point) => window.__DG__!.map.isSolidAt(point)),
    carCorners(await readCar(page), PICKUP),
  );
  expect(overlapping).toEqual([]);
});

test('the car drives under a tree crown, right past the trunk', async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  await startGame(page);
  await page.keyboard.down('ArrowUp');
  // The tree stands at col 11, row 20, so the lane leaves a few pixels between car and trunk.
  await page.evaluate(
    (heading) => window.__DG__!.placeCar({ col: 9.5, row: 20.35 }, heading, 150),
    HEADING_ALONG_COLS,
  );
  const slowest = await page.waitForFunction(() => {
    const { position, speed } = window.__DG__!.getCar();
    const progress = window as { slowest?: number };
    progress.slowest = Math.min(progress.slowest ?? speed, speed);
    const col = (position.x + position.y) / 128;
    return col > 12 || progress.slowest < 100 ? { speed: progress.slowest } : undefined;
  });
  expect((await slowest.jsonValue())!.speed).toBeGreaterThan(100);
  await testInfo.attach('past-the-trunk', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
});
