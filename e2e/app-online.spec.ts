import { expect as baseExpect, test } from '@playwright/test';
import { PROTOCOL_VERSION } from '../src/net/protocol';
import { connectPagesAsPhones } from './support/lanPlugin';

const PAGE = 'https://gra.example.com/';

/** Two players take turns loading the machine that runs the tests. */
test.slow();
const expect = baseExpect.configure({ timeout: 15_000 });

test.beforeEach(async ({ context }) => {
  await connectPagesAsPhones(context);
  await context.route('**/config.json', (route) =>
    route.fulfill({ json: { gameServer: 'localhost:2567', page: PAGE } }),
  );
});

test('a player of the app invites a friend in a browser to a room on the server', async ({
  page: app,
  context,
  browser,
}, testInfo) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await app.goto('/');
  await expect(app.getByRole('button', { name: 'Graj przez hotspot' })).toBeVisible();
  await app.getByRole('button', { name: 'Graj online' }).click();
  await app.getByLabel('Twoje imię').fill('Ola');
  await app.getByRole('button', { name: 'Utwórz pokój' }).click();
  await expect(app.getByRole('img', { name: /Kod QR/ })).toBeVisible();
  await testInfo.attach('lobby', { body: await app.screenshot(), contentType: 'image/png' });
  const code = (await app.locator('.room-code').textContent())!.replace(/\D/g, '');

  await app.getByRole('button', { name: 'Kopiuj link' }).click();
  await expect(app.getByRole('button', { name: 'Skopiowane' })).toBeVisible();
  const link = await app.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(`${PAGE}?pokoj=${code}`);

  const friendContext = await browser.newContext();
  const friend = await friendContext.newPage();
  await friend.goto(`/${new URL(link).search}`);
  await friend.getByRole('button', { name: 'Dołącz' }).click();
  await expect(app.getByRole('listitem')).toHaveCount(2);
  await app.getByRole('button', { name: 'Zacznij' }).click();
  await expect
    .poll(() => friend.evaluate(() => window.__DG_ONLINE__!.getRoom()?.phase))
    .toBe('driving');
  await friendContext.close();
});

test('the link can be copied where the clipboard is refused to pages', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read']);
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('Write permission denied.'));
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Graj online' }).click();
  await page.getByRole('button', { name: 'Utwórz pokój' }).click();
  await page.getByRole('button', { name: 'Kopiuj link' }).click();
  await expect(page.getByRole('button', { name: 'Skopiowane' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(`${PAGE}?pokoj=`);
});

test('an app older than the server asks for an update', async ({ page }) => {
  await page.route('**/matchmake/**', (route) => {
    const request = route.request();
    if (request.method() !== 'POST') return route.continue();
    const body = { ...request.postDataJSON(), protocolVersion: PROTOCOL_VERSION - 1 };
    return route.continue({ postData: JSON.stringify(body) });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Graj online' }).click();
  await page.getByRole('button', { name: 'Utwórz pokój' }).click();
  await expect(page.getByRole('alert')).toContainText('Zaktualizuj ją');
});
