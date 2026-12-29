import { expect, test, type Page } from '@playwright/test';
import { VAN } from '../src/core/car/carSpec';
import { TRAFFIC_KIND_IDS } from '../src/core/traffic/trafficKinds';
import { FREE_SHIFT, startGame } from './support/game';

const countVehicles = (page: Page) => page.evaluate(() => window.__DG__!.getTraffic().length);

test.beforeEach(async ({ page }) => {
  await startGame(page, FREE_SHIFT, { hasTraffic: true });
});

test('ten kinds of vehicles drive around the city', async ({ page }, testInfo) => {
  const readKinds = () =>
    page.evaluate(() => [...new Set(window.__DG__!.getTraffic().map(({ kind }) => kind.id))]);
  expect((await readKinds()).sort()).toEqual([...TRAFFIC_KIND_IDS].sort());

  const start = await page.evaluate(() =>
    window.__DG__!.getTraffic().map(({ car }) => car.position),
  );
  await page.waitForFunction(
    (from) =>
      window
        .__DG__!.getTraffic()
        .filter(({ car }, i) =>
          from[i] ? Math.hypot(car.position.x - from[i].x, car.position.y - from[i].y) > 90 : false,
        ).length >
      from.length / 2,
    start,
  );
  await testInfo.attach('traffic', { body: await page.screenshot(), contentType: 'image/png' });
});

test('the density slider fills and empties the roads', async ({ page }) => {
  const usual = await countVehicles(page);
  expect(usual).toBeGreaterThan(10);
  await page.keyboard.press('t');
  const field = page.getByRole('spinbutton', { name: 'Gęstość ruchu ulicznego' });
  await expect(field).toHaveValue('50');
  await field.fill('100');
  await field.press('Enter');
  await expect.poll(() => countVehicles(page)).toBeGreaterThan(usual * 1.5);
  await field.fill('0');
  await field.press('Enter');
  await expect.poll(() => countVehicles(page)).toBe(0);
});

test('a vehicle that was hit is pushed away and drives back onto its lane', async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000);
  const id = await page.evaluate((spec) => {
    const { getTraffic, placeCar, map } = window.__DG__!;
    const {
      car,
      kind,
      id: hitId,
    } = getTraffic().find(
      ({ kind: { id: kindId }, mode }) =>
        kindId === 'sedan' &&
        mode.type === 'driving' &&
        mode.route[0]!.from.junction === undefined &&
        map.isRoad(mode.route[0]!.from.col, mode.route[0]!.from.row),
    )!;
    // Right beside the car and heading for its flank.
    const heading = car.heading + Math.PI / 2;
    const gap = (spec.length + kind.spec.width) / 2 + 12;
    const x = car.position.x - Math.cos(heading) * gap;
    const y = car.position.y + Math.sin(heading) * gap;
    placeCar({ col: (x + y) / 128, row: (y - x) / 128 }, heading, 420);
    return hitId;
  }, VAN);
  const waitForMode = (type: string) =>
    page.waitForFunction(
      ([hitId, wanted]) =>
        window.__DG__!.getTraffic().find((vehicle) => vehicle.id === hitId)!.mode.type === wanted,
      [id, type] as const,
      { timeout: 60_000 },
    );
  await waitForMode('knocked');
  await testInfo.attach('hit', { body: await page.screenshot(), contentType: 'image/png' });
  await page.evaluate(() => window.__DG__!.placeCar({ col: 20, row: 17 }, -Math.PI / 4));
  await waitForMode('driving');
});
