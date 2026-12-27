import { expect, test, type Page } from '@playwright/test';
import { startGame } from './support/game';

const HEADING_ALONG_COLS = -Math.PI / 4;

/** Sends the car at a prop of the given kind, along the columns; returns the prop's id. */
async function driveInto(page: Page, kind: string, speed: number): Promise<number> {
  return page.evaluate(
    ([kindId, heading, carSpeed]) => {
      const { getProps, placeCar, map } = window.__DG__!;
      const gap = 80;
      const tileOf = ({ x, y }: { x: number; y: number }) => ({
        col: (x + y) / 128,
        row: (y - x) / 128,
      });
      const before = (position: { x: number; y: number }) =>
        tileOf({
          x: position.x - Math.cos(heading) * gap,
          y: position.y + Math.sin(heading) * gap,
        });
      const prop = getProps().find(({ kind: { id }, body }) => {
        const { col, row } = before(body.position);
        return (
          id === kindId &&
          [-1, 0].every((c) => map.isClearTile(Math.round(col) + c, Math.round(row)))
        );
      })!;
      placeCar(before(prop.body.position), heading, carSpeed);
      return prop.id;
    },
    [kind, HEADING_ALONG_COLS, speed] as const,
  );
}

const readProp = (page: Page, id: number) =>
  page.evaluate((propId) => {
    const { phase, tilt } = window.__DG__!.getProps()[propId]!;
    return { phase, tilt };
  }, id);

test.beforeEach(async ({ page }) => {
  await startGame(page);
});

for (const kind of ['hydrant', 'street-lamp', 'traffic-light', 'cafe-parasol']) {
  test(`a fast car knocks over a prop: ${kind}`, async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', ({ message }) => errors.push(message));
    const id = await driveInto(page, kind, 420);
    await expect.poll(async () => (await readProp(page, id)).tilt).toBeGreaterThan(0.5);
    await testInfo.attach(kind, { body: await page.screenshot(), contentType: 'image/png' });
    await expect.poll(async () => (await readProp(page, id)).phase).toBe('resting');
    expect(errors).toEqual([]);
  });
}

test('a new shift puts everything back in its place', async ({ page }) => {
  const id = await driveInto(page, 'hydrant', 420);
  await expect.poll(async () => (await readProp(page, id)).phase).toBe('resting');
  await page.keyboard.press('r');
  await expect.poll(async () => (await readProp(page, id)).phase).toBe('placed');
});
