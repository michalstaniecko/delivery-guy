import { expect, test, type Page } from '@playwright/test';
import { VAN } from '../src/core/car/carSpec';
import { CAMPAIGN, openBriefing, openStartScreen, playButton, startGame } from './support/game';

const HEADING_ALONG_COLS = -Math.PI / 4;

const readShift = (page: Page) => page.evaluate(() => window.__DG__!.getShift()!);
const mapCols = (page: Page) => page.evaluate(() => window.__DG__!.map.cols);
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const briefing = (page: Page) => page.getByRole('region', { name: 'Twoja misja' });
const city = (page: Page, name: string) => page.getByRole('article', { name });

/** Lets the player start as if these missions had been passed, unless the page saved more. */
async function havePassed(page: Page, ...ids: string[]): Promise<void> {
  const progress = Object.fromEntries(ids.map((id) => [id, { points: 100, stars: 1 }]));
  await page.addInitScript((saved) => {
    const key = 'delivery-guy:campaign';
    if (!localStorage.getItem(key)) localStorage.setItem(key, saved);
  }, JSON.stringify(progress));
}

const missionsOf = (map: string) => [1, 2, 3].map((number) => `${map}-${number}`);

async function deliverEverything(page: Page): Promise<void> {
  // A key pressed and released between two slow frames would go unnoticed.
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await readShift(page)).phase).toBe('driving');
  await page.keyboard.up('ArrowUp');
  const addresses = await page.evaluate(() =>
    window.__DG__!.places!.deliveries.map(({ id }) => id),
  );
  for (const id of addresses) {
    if ((await readShift(page)).parcelsOnBoard === 0) {
      await parkAt(page, 'M');
      await expect.poll(async () => (await readShift(page)).parcelsOnBoard).toBeGreaterThan(0);
    }
    await parkAt(page, id);
    await expect.poll(async () => (await readShift(page)).deliveredIds).toContain(id);
  }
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

test('a new player begins with the first mission and finds the rest locked', async ({
  page,
}, testInfo) => {
  await openStartScreen(page, CAMPAIGN);
  await expect(playButton(page)).toContainText('Zielona Dolina, misja 1 z 3');
  await testInfo.attach('start', { body: await page.screenshot(), contentType: 'image/png' });

  await button(page, 'Misje').click();
  await expect(button(page, /Pierwszy dzień/)).toBeEnabled();
  await expect(button(page, /Szkło pani Zosi/)).toBeDisabled();
  await expect(button(page, /Dzień targowy/)).toContainText('W aplikacji');
  await expect(city(page, 'Zakole')).toContainText('Najpierw zalicz: Zielona Dolina');
  await testInfo.attach('missions', { body: await page.screenshot(), contentType: 'image/png' });
});

// Chromium paints these pictures either way; only WebKit on iOS needs the layer (see missions.css).
test('greyed pictures of locked cities have a layer of their own', async ({ page }) => {
  await openStartScreen(page, CAMPAIGN);
  await button(page, 'Misje').click();
  const pictures = page.locator('.city--locked .city__view');
  await expect(pictures).toHaveCount(5);
  for (const picture of await pictures.all()) {
    await expect(picture).toHaveCSS('filter', 'grayscale(1)');
    await expect(picture).toHaveCSS('will-change', 'transform');
    await expect(picture).toHaveJSProperty('naturalWidth', 960);
  }
});

test('passing a mission leads to the next one, also after a reload', async ({ page }) => {
  test.setTimeout(90_000);
  await startGame(page, CAMPAIGN);
  expect(await page.evaluate(() => window.__DG__!.places!.deliveries.length)).toBe(3);
  await deliverEverything(page);
  await button(page, 'Następna misja').click();
  await expect(briefing(page)).toContainText('Szkło pani Zosi');
  await expect(briefing(page)).toContainText('najwyżej 2 stłuczki');

  await openBriefing(page, CAMPAIGN);
  await expect(briefing(page)).toContainText('Szkło pani Zosi');
});

test('missions passed meanwhile in another tab are not lost', async ({ page, context }) => {
  test.setTimeout(90_000);
  await startGame(page, CAMPAIGN);
  const otherTab = await context.newPage();
  await havePassed(otherTab, ...missionsOf('zielona-dolina'));
  await openStartScreen(otherTab, CAMPAIGN);
  await expect(playButton(otherTab)).toContainText('Zakole, misja 1 z 3');
  await otherTab.close();

  await deliverEverything(page);
  await button(page, 'Następna misja').click();
  await expect(briefing(page)).toContainText('Zakole, misja 1 z 3');
  await openStartScreen(page, CAMPAIGN);
  await expect(playButton(page)).toContainText('Zakole, misja 1 z 3');
});

test('the player chooses a car after seeing the mission', async ({ page }) => {
  test.setTimeout(90_000);
  const cars = page.getByRole('group', { name: 'Auto' });
  await openStartScreen(page, CAMPAIGN);
  await expect(cars).toHaveCount(0);
  await button(page, 'Misje').click();
  await button(page, /Pierwszy dzień/).click();
  await expect(briefing(page)).toContainText('Trzy paczki na dobry początek');
  await cars.getByRole('radio', { name: /Dostawcze/ }).check({ force: true });
  await button(page, 'Zacznij zmianę').click();
  expect((await readShift(page)).parcelCapacity).toBe(6);

  await deliverEverything(page);
  await button(page, 'Zmień auto').click();
  await expect(briefing(page)).toContainText('Pierwszy dzień');
  await expect(cars.getByRole('radio', { name: /Dostawcze/ })).toBeChecked();
});

test('going back from a mission returns to where it was chosen', async ({ page }) => {
  await openBriefing(page, CAMPAIGN);
  await button(page, 'Wróć').click();
  await expect(playButton(page)).toBeVisible();
  await button(page, 'Misje').click();
  await button(page, /Pierwszy dzień/).click();
  await expect(briefing(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Misje' })).toBeVisible();
});

test('the last mission of a city opens the next city', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await havePassed(page, 'zielona-dolina-1', 'zielona-dolina-2');
  await startGame(page, CAMPAIGN);
  await deliverEverything(page);
  await expect(page.getByText('Czeka na Ciebie Zakole.')).toBeVisible();
  await testInfo.attach('opened', { body: await page.screenshot(), contentType: 'image/png' });
  await button(page, 'Następna misja').click();
  await expect.poll(() => mapCols(page)).toBe(80);
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(briefing(page)).toContainText('Zakole, misja 1 z 3');
});

test('one collision too many breaks fragile parcels and ends the shift', async ({ page }) => {
  test.setTimeout(120_000);
  await havePassed(page, 'zielona-dolina-1');
  await startGame(page, CAMPAIGN, { hasTraffic: true });
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await readShift(page)).phase).toBe('driving');
  const collisions = () =>
    page.evaluate(() => window.__DG__!.getDrivingRecord().offences.collision);
  // The other car may turn off just in time, so one attempt more or less makes no difference.
  await expect(async () => {
    if ((await collisions()) < 3) await driveIntoSomeone(page);
    await expect.poll(collisions, { timeout: 3000 }).toBe(3);
  }).toPass({ timeout: 90_000 });
  await expect(page.getByRole('heading', { name: 'Paczki się potłukły' })).toBeVisible();
  await expect(button(page, 'Następna misja')).toHaveCount(0);
});

/** Puts the car right behind another one and lets it go faster. */
async function driveIntoSomeone(page: Page): Promise<void> {
  await page.evaluate((spec) => {
    const { getTraffic, placeCar } = window.__DG__!;
    const { car, kind } = getTraffic().find(({ mode }) => mode.type === 'driving')!;
    const gap = (spec.length + kind.spec.length) / 2 + 8;
    const x = car.position.x - Math.cos(car.heading) * gap;
    const y = car.position.y + Math.sin(car.heading) * gap;
    placeCar({ col: (x + y) / 128, row: (y - x) / 128 }, car.heading, 420);
  }, VAN);
}

test('a city that fails to load leaves the player on the current mission', async ({ page }) => {
  await havePassed(page, ...missionsOf('zielona-dolina'), 'zakole-1');
  await page.route('**/maps/zielona-dolina.json', (route) => route.abort());
  await openStartScreen(page, CAMPAIGN);
  await button(page, 'Misje').click();
  await button(page, /Pierwszy dzień/).click();
  // Phaser tries a failed download several times before it gives up.
  await expect(page.getByRole('heading', { name: 'Misje' })).toBeHidden({ timeout: 20_000 });
  await expect(briefing(page)).toContainText('Zakole, misja 2 z 3');
  expect(await mapCols(page)).toBe(80);
});

test('every climate has a look of its own, and going back brings the first one back', async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const cities = ['zielona-dolina', 'zakole', 'rudy-kanion', 'slona-oaza', 'sniezna-przelecz'];
  await havePassed(page, ...cities.flatMap(missionsOf));
  const loaded: string[] = [];
  page.on('response', (response) => loaded.push(new URL(response.url()).pathname));
  await openStartScreen(page, CAMPAIGN);
  await expect(playButton(page)).toContainText('Lodowa Zatoka, misja 1 z 3');
  expect(loaded).toContain('/assets/world/climates/zima/ground.webp');
  expect(loaded).not.toContain('/assets/world/ground.webp');
  await testInfo.attach('zima', { body: await page.screenshot(), contentType: 'image/png' });
  await button(page, 'Misje').click();

  for (const [mission, place, ground] of [
    ['Zachodni brzeg', 'Rudy Kanion', '/assets/world/climates/pustynia/ground.webp'],
    ['Pierwszy dzień', 'Zielona Dolina', '/assets/world/ground.webp'],
  ] as const) {
    await button(page, new RegExp(mission)).click();
    await expect(briefing(page)).toContainText(place);
    expect(loaded).toContain(ground);
    await testInfo.attach(place, { body: await page.screenshot(), contentType: 'image/png' });
    await button(page, 'Wróć').click();
  }
  expect(errors).toEqual([]);
});
