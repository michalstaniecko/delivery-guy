import { expect, test, type Page } from '@playwright/test';
import { FREE_SHIFT, startGame } from './support/game';

/** GPU work that stops the game for a moment, so it must not happen while driving. */
interface GpuCounts {
  compiledPrograms: number;
  uploadedTextures: number;
}

declare global {
  interface Window {
    __GPU__: GpuCounts;
  }
}

/** Tiles all over the city, to meet as many mixes of buildings, trees and markers as possible. */
const VIEWS = [
  { col: 3, row: 3 },
  { col: 13, row: 10 },
  { col: 19, row: 16 },
  { col: 33, row: 9 },
  { col: 41, row: 16 },
  { col: 33, row: 25 },
  { col: 13, row: 30 },
  { col: 3, row: 17 },
];

async function countGpuWork(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__GPU__ = { compiledPrograms: 0, uploadedTextures: 0 };
    const gl = WebGLRenderingContext.prototype;
    const { linkProgram, texImage2D } = gl;
    gl.linkProgram = function (...args) {
      window.__GPU__.compiledPrograms++;
      return linkProgram.apply(this, args);
    };
    gl.texImage2D = function (...args: unknown[]) {
      window.__GPU__.uploadedTextures++;
      return Reflect.apply(texImage2D, this, args);
    };
  });
}

async function waitFrames(page: Page, count: number): Promise<void> {
  await page.evaluate(
    (frames) =>
      new Promise<void>((resolve) => {
        const next = (left: number) =>
          left === 0 ? resolve() : requestAnimationFrame(() => next(left - 1));
        next(frames);
      }),
    count,
  );
}

const gpuCounts = (page: Page) => page.evaluate(() => ({ ...window.__GPU__ }));

// CI draws without a GPU, where these tests take from 15 to over 30 seconds.
test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ page }) => {
  await countGpuWork(page);
  await startGame(page, FREE_SHIFT, { hasTraffic: true });
  await waitFrames(page, 10);
});

test('driving through the city compiles no shaders', async ({ page }) => {
  const before = await gpuCounts(page);
  for (const tile of VIEWS) {
    await page.evaluate((to) => window.__DG__!.placeCar(to, 0), tile);
    await waitFrames(page, 12);
  }
  const after = await gpuCounts(page);
  expect(before.compiledPrograms).toBeGreaterThan(0);
  expect(after.compiledPrograms).toBe(before.compiledPrograms);
});

test('knocking things over compiles no shaders', async ({ page }) => {
  const before = await gpuCounts(page);
  // Along the curb, right in front of a lamp.
  await page.evaluate(() => window.__DG__!.placeCar({ col: 12.5, row: 1.28 }, -Math.PI / 4, 420));
  await page.waitForFunction(() =>
    window
      .__DG__!.getProps()
      .some(({ kind, phase }) => kind.id === 'street-lamp' && phase !== 'placed'),
  );
  await waitFrames(page, 20);
  expect((await gpuCounts(page)).compiledPrograms).toBe(before.compiledPrograms);
});

test('the display is not redrawn while nothing on it changes', async ({ page }) => {
  // Lets the camera settle, as the ground around it is prepared over several frames.
  await waitFrames(page, 60);
  const before = await gpuCounts(page);
  await waitFrames(page, 30);
  expect(await gpuCounts(page)).toEqual(before);
});
