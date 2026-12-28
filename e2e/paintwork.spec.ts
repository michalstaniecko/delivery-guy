import { expect, test } from '@playwright/test';
import { VEHICLE_IDS } from '../src/core/car/vehicles';
import { TRAFFIC_KIND_IDS } from '../src/core/traffic/trafficKinds';
import { countKeyColour } from './support/canvas';
import { startGame } from './support/game';

const TEXTURES = [
  ...VEHICLE_IDS.map((id) => `/assets/vehicles/${id}.webp`),
  ...TRAFFIC_KIND_IDS.map((id) => `/assets/traffic/${id}.webp`),
];

test('every car can be painted, as its texture shows paintwork in the key colour', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/');
  for (const texture of TEXTURES) {
    expect(await countKeyColour(page, texture), texture).toBeGreaterThan(10_000);
  }
});

test('the key colour is never seen in the game or on the cards in the menu', async ({ page }) => {
  await page.goto('/');
  for (const id of VEHICLE_IDS) {
    expect(await countKeyColour(page, `/assets/vehicles/${id}-card.webp`)).toBe(0);
  }
  await startGame(page);
  await page.waitForTimeout(500);
  const { width, height } = page.viewportSize()!;
  const png = await page.screenshot({
    clip: { x: width / 2 - 80, y: height / 2 - 80, width: 160, height: 160 },
  });
  expect(await countKeyColour(page, `data:image/png;base64,${png.toString('base64')}`)).toBe(0);
});
