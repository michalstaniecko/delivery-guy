import { expect, test, type Page } from '@playwright/test';
import { VAN } from '../src/core/car/carSpec';
import { FREE_SHIFT, startGame } from './support/game';

const HEADING_ALONG_COLS = -Math.PI / 4;
/** The road past the depot; traffic toward higher columns keeps to the lower of its two rows. */
const OWN_LANE = 17;
const ONCOMING_LANE = 16;

const readRecord = (page: Page) => page.evaluate(() => window.__DG__!.getDrivingRecord());

async function driveAlongRow(page: Page, row: number): Promise<void> {
  await page.keyboard.down('ArrowUp');
  await page.evaluate(
    ([startRow, heading]) => window.__DG__!.placeCar({ col: 5, row: startRow }, heading, 200),
    [row, HEADING_ALONG_COLS] as const,
  );
}

test('driving in lane earns points', async ({ page }) => {
  // At the 4 frames per second of a slow CI browser, clamped frames (see SIMULATION.maxFrameDt)
  // stretch this drive of 2 s to over 6 s.
  test.setTimeout(60_000);
  await startGame(page);
  await driveAlongRow(page, OWN_LANE);
  await expect
    .poll(async () => (await readRecord(page)).metresInLane, { timeout: 30_000 })
    .toBeGreaterThan(30);
  const { offences } = await readRecord(page);
  expect(offences).toEqual({ wrongWay: 0, onSidewalk: 0, collision: 0 });
});

test('driving against the traffic costs points and shows up in the result', async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000);
  await startGame(page);
  await driveAlongRow(page, ONCOMING_LANE);
  await expect
    .poll(async () => (await readRecord(page)).offences.wrongWay, { timeout: 30_000 })
    .toBe(1);
  await testInfo.attach('wrong-way', { body: await page.screenshot(), contentType: 'image/png' });
  await page.keyboard.up('ArrowUp');

  for (const id of ['A', 'B', 'C', 'M', 'D', 'E', 'F']) {
    const servicesBefore = await countServices(page);
    await parkAt(page, id);
    await expect.poll(() => countServices(page), { timeout: 15_000 }).toBe(servicesBefore + 1);
  }
  const breakdown = page.getByLabel('Skąd te punkty');
  await expect(breakdown).toContainText('Dostawy+600');
  await expect(breakdown).toContainText('Jazda pod prąd−20');
  await expect(breakdown).not.toContainText('Stłuczka');
  await testInfo.attach('result', { body: await page.screenshot(), contentType: 'image/png' });

  await page.getByRole('button', { name: 'Jeszcze raz' }).click();
  await expect.poll(async () => (await readRecord(page)).offences.wrongWay).toBe(0);
});

test('driving into another vehicle counts as a collision', async ({ page }) => {
  await startGame(page, FREE_SHIFT, { hasTraffic: true });
  await page.keyboard.down('ArrowUp');
  await expect.poll(() => page.evaluate(() => window.__DG__!.getShift()!.phase)).toBe('driving');
  await page.evaluate((spec) => {
    const { getTraffic, placeCar } = window.__DG__!;
    const { car, kind } = getTraffic().find(({ kind: { id } }) => id === 'sedan')!;
    // Right behind it and faster.
    const gap = (spec.length + kind.spec.length) / 2 + 8;
    const x = car.position.x - Math.cos(car.heading) * gap;
    const y = car.position.y + Math.sin(car.heading) * gap;
    placeCar({ col: (x + y) / 128, row: (y - x) / 128 }, car.heading, 420);
  }, VAN);
  await expect
    .poll(async () => (await readRecord(page)).offences.collision)
    .toBeGreaterThanOrEqual(1);
});

/** Deliveries and visits to the depot that have been completed. */
function countServices(page: Page): Promise<number> {
  return page.evaluate(() => {
    const { deliveredIds, parcelsOnBoard } = window.__DG__!.getShift()!;
    const parcelsLoaded = deliveredIds.length + parcelsOnBoard;
    return deliveredIds.length + (parcelsLoaded > 3 ? 1 : 0);
  });
}

async function parkAt(page: Page, id: string): Promise<void> {
  await page.evaluate(
    ([placeId, heading]) => {
      const { depot, deliveries } = window.__DG__!.places!;
      const { col, row } = [depot, ...deliveries].find((place) => place.id === placeId)!;
      window.__DG__!.placeCar({ col, row }, heading);
    },
    [id, HEADING_ALONG_COLS] as const,
  );
}
