import { expect, test, type Page } from '@playwright/test';

const loadingScreen = (page: Page) => page.locator('#loading');
const bar = (page: Page) => page.getByRole('progressbar', { name: 'Ładowanie gry' });

/** Holds back matching files until the returned function is called. */
async function holdBack(page: Page, url: string | RegExp): Promise<() => void> {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(url, async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

test('the loading screen shows before the code arrives, then counts files until the city is ready', async ({
  page,
}, testInfo) => {
  const sendCode = await holdBack(page, /assets\/index-.*\.js/);
  const sendTraffic = await holdBack(page, '**/assets/traffic/*');
  await page.goto('/', { waitUntil: 'commit' });

  await expect(page.getByText('Ładowanie gry…')).toBeVisible();
  await expect(bar(page)).not.toHaveAttribute('aria-valuenow');
  await testInfo.attach('code', { body: await page.screenshot(), contentType: 'image/png' });

  sendCode();
  await expect(page.getByText(/Ładowanie miasta… [1-9]\d?%/)).toBeVisible();
  await testInfo.attach('files', { body: await page.screenshot(), contentType: 'image/png' });
  await expect(page.getByRole('dialog')).toHaveCount(0);

  sendTraffic();
  await expect(loadingScreen(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Zacznij zmianę' })).toBeVisible();
});

test('a link to a room goes through the loading screen too', async ({ page }) => {
  const sendTraffic = await holdBack(page, '**/assets/traffic/*');
  await page.goto('/?pokoj=123456', { waitUntil: 'commit' });
  await expect(page.getByText(/Ładowanie miasta… [1-9]\d?%/)).toBeVisible();
  sendTraffic();
  await expect(loadingScreen(page)).toHaveCount(0);
});

test('a file that fails to load does not keep the player on the loading screen', async ({
  page,
}) => {
  await page.route('**/assets/traffic/sedan.webp', (route) => route.fulfill({ status: 404 }));
  await page.goto('/');
  await expect(loadingScreen(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Zacznij zmianę' })).toBeVisible();
});

test('the player learns that the code of the game could not be downloaded', async ({ page }) => {
  await page.route(/assets\/index-.*\.js/, (route) => route.abort());
  await page.goto('/');
  await expect(page.getByText('Nie udało się wczytać gry.')).toBeVisible();
  await expect(bar(page)).toBeHidden();
});

test('the player learns that the game could not start', async ({ page }) => {
  await page.route(/assets\/index-.*\.js/, (route) =>
    route.fulfill({ contentType: 'text/javascript', body: "throw new Error('broken')" }),
  );
  await page.goto('/');
  await expect(page.getByText('Nie udało się uruchomić gry.')).toBeVisible();
  await expect(bar(page)).toBeHidden();
});

test('the player learns that the browser cannot draw the game', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string) {
      return id.includes('webgl') ? null : Reflect.apply(getContext, this, [id]);
    } as typeof getContext;
  });
  await page.goto('/');
  await expect(page.getByText('Nie udało się uruchomić gry.')).toBeVisible();
});
