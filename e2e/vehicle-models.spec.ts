import { expect, test, type Page } from '@playwright/test';
import { countChangedPixels } from './support/canvas';
import { openStartScreen, startGame } from './support/game';

const OPEN_ROAD = { col: 6, row: 15 };
/** The pull of a bent wheel turns a car by this much in a small part of a second. */
const SLIGHT_TURN = Math.PI / 180;

async function photographCar(page: Page): Promise<string> {
  const { width, height } = page.viewportSize()!;
  const clip = { x: width / 2 - 80, y: height / 2 - 80, width: 160, height: 160 };
  return `data:image/png;base64,${(await page.screenshot({ clip })).toString('base64')}`;
}

async function parkAt(page: Page, heading: number): Promise<void> {
  await page.evaluate(([tile, angle]) => window.__DG__!.placeCar(tile, angle), [
    OPEN_ROAD,
    heading,
  ] as const);
  await page.waitForTimeout(300);
}

test('a car shows even the slightest turn, so it never jumps from one direction to another', async ({
  page,
}) => {
  await startGame(page);
  await parkAt(page, 0.3);
  await page.waitForTimeout(700);
  let before = await photographCar(page);
  for (let i = 1; i <= 5; i++) {
    await parkAt(page, 0.3 + i * SLIGHT_TURN);
    const after = await photographCar(page);
    expect(await countChangedPixels(page, before, after), `turn ${i}`).toBeGreaterThan(100);
    before = after;
  }
});

test('the city and its cars are still there after the phone took the graphics card away for a while', async ({
  page,
}) => {
  await startGame(page);
  await parkAt(page, 0.3);
  await page.waitForTimeout(700);
  const before = await photographCar(page);
  await page.evaluate(async () => {
    const gl = document.querySelector<HTMLCanvasElement>('#game canvas')!.getContext('webgl')!;
    const extension = gl.getExtension('WEBGL_lose_context')!;
    const pause = () => new Promise((resolve) => setTimeout(resolve, 300));
    extension.loseContext();
    await pause();
    extension.restoreContext();
    await pause();
  });
  await page.waitForTimeout(1000);
  expect(await countChangedPixels(page, before, await photographCar(page))).toBeLessThan(500);
});

test('models are drawn without disturbing the rest of the picture, also one picked in the menu', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (/GL_INVALID|WebGL: /.test(message.text())) errors.push(message.text());
  });
  await openStartScreen(page, '/', { hasTraffic: true });
  await page.getByRole('radio', { name: /Sportowe/ }).check({ force: true });
  await page.getByRole('button', { name: 'Zacznij zmianę' }).click();
  await page.waitForTimeout(1000);
  expect(errors).toEqual([]);
});
