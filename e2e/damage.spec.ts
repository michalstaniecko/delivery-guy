import { expect, test, type Page } from '@playwright/test';
import type { Damage } from '../src/core/car/damage';
import { countChangedPixels, countKeyColour } from './support/canvas';
import { startGame } from './support/game';

const OPEN_ROAD = { col: 6, row: 15 };
const WRECKED: Damage = {
  frontLeft: 1,
  frontRight: 0.8,
  left: 0.6,
  right: 0.6,
  rearLeft: 0.7,
  rearRight: 0.7,
};

const asUrl = (png: Buffer) => `data:image/png;base64,${png.toString('base64')}`;

/** The middle of the window, where the car stands. */
async function photographCar(page: Page): Promise<string> {
  await page.waitForTimeout(700);
  const { width, height } = page.viewportSize()!;
  const clip = { x: width / 2 - 80, y: height / 2 - 80, width: 160, height: 160 };
  return asUrl(await page.screenshot({ clip }));
}

test('a crash into a building crushes the front, and a new shift brings a straight car', async ({
  page,
}) => {
  await startGame(page);
  await page.evaluate(() => {
    const { map, placeCar } = window.__DG__!;
    const isFree = (col: number, row: number) => !map.isSolidTile(col, row);
    for (let row = 1; row < 30; row++) {
      for (let col = 1; col < 30; col++) {
        if (isFree(col, row) && isFree(col + 1, row) && !isFree(col + 2, row)) {
          placeCar({ col, row }, -Math.PI / 4, 420);
          return;
        }
      }
    }
  });
  await page.waitForFunction(() => window.__DG__!.getCar().damage.frontLeft > 0.1);
  const { frontLeft, frontRight, rearLeft, rearRight } = await page.evaluate(
    () => window.__DG__!.getCar().damage,
  );
  expect(frontLeft + frontRight).toBeGreaterThan(rearLeft + rearRight);

  await page.keyboard.press('r');
  await page.waitForFunction(() =>
    Object.values(window.__DG__!.getCar().damage).every((extent) => extent === 0),
  );
});

test('dents show on the car, with no trace of the key colour', async ({ page }, testInfo) => {
  await startGame(page);
  const park = (damage?: Damage) =>
    page.evaluate(([tile, dents]) => window.__DG__!.placeCar(tile, -0.5, 0, dents), [
      OPEN_ROAD,
      damage,
    ] as const);
  await park();
  const straight = await photographCar(page);
  await park(WRECKED);
  const crushed = await photographCar(page);
  await testInfo.attach('crushed', {
    body: Buffer.from(crushed.split(',')[1]!, 'base64'),
    contentType: 'image/png',
  });
  expect(await countChangedPixels(page, straight, crushed)).toBeGreaterThan(800);
  expect(await countKeyColour(page, crushed)).toBe(0);
});
