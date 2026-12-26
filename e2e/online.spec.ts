import { expect, test, type Browser, type Page, type WebSocketRoute } from '@playwright/test';

/** Two players take turns loading the machine that runs the tests. */
test.slow();

async function openOnline(page: Page, address = '/'): Promise<void> {
  await page.goto(address);
  if (address === '/') await page.getByRole('button', { name: 'Graj online' }).click();
  await expect(page.getByRole('heading', { name: 'Graj online' })).toBeVisible();
}

async function createRoom(page: Page, name = 'Ola'): Promise<string> {
  await openOnline(page);
  await page.getByLabel('Twoje imię').fill(name);
  await page.getByRole('button', { name: 'Utwórz pokój' }).click();
  await expect(page.getByRole('heading', { name: 'Poczekalnia' })).toBeVisible();
  return (await page.locator('.room-code').textContent())!;
}

async function joinWithCode(browser: Browser, code: string, name = 'Janek'): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await openOnline(page);
  await page.getByLabel('Twoje imię').fill(name);
  await page.getByLabel('Kod pokoju').fill(code);
  await page.getByRole('button', { name: 'Dołącz' }).click();
  await expect(page.getByRole('heading', { name: 'Poczekalnia' })).toBeVisible();
  return page;
}

const phaseOf = (page: Page) => page.evaluate(() => window.__DG_ONLINE__!.getRoom()?.phase);

/** Where a page draws the host's car; the host is the first in the room. */
const hostCarOn = (page: Page) =>
  page.evaluate(() => [...window.__DG_ONLINE__!.getCars().values()][0]!.position);

test('friends meet with a code, drive in one city and see the result', async ({
  page: host,
  browser,
}) => {
  const code = await createRoom(host);
  expect(code).toMatch(/^\d{3} \d{3}$/);
  const guest = await joinWithCode(browser, code);
  await expect(host.getByRole('listitem').filter({ hasText: 'Janek' })).toBeVisible();
  await expect(guest.getByRole('button', { name: 'Czekamy, aż Ola zacznie' })).toBeDisabled();

  await host.getByText('Wyścig kurierów').click();
  await expect(guest.locator('.menu').getByText('Wyścig kurierów')).toBeVisible();
  await host.getByRole('button', { name: 'Zacznij' }).click();
  await expect.poll(() => phaseOf(guest)).toBe('driving');
  await expect(guest.getByRole('list', { name: 'Zlecenia' }).getByRole('listitem')).not.toHaveCount(
    0,
  );

  const start = await hostCarOn(guest);
  await host.keyboard.down('ArrowUp');
  await expect
    .poll(async () => {
      const { x, y } = await hostCarOn(guest);
      return Math.hypot(x - start.x, y - start.y);
    })
    .toBeGreaterThan(100);
  await host.keyboard.up('ArrowUp');

  for (const page of [host, guest]) {
    await expect(page.getByRole('heading', { name: /Wygrywa|Remis/ })).toBeVisible({
      timeout: 15_000,
    });
  }
  await host.getByRole('button', { name: 'Zmień auta lub tryb' }).click();
  await expect(guest.getByRole('heading', { name: 'Poczekalnia' })).toBeVisible();
});

test('a link leads to the room, and a reload keeps the seat', async ({ page: host, browser }) => {
  await createRoom(host);
  const guest = await (await browser.newContext()).newPage();
  await openOnline(guest, host.url());
  await guest.getByRole('button', { name: 'Dołącz' }).click();
  const crew = guest.getByRole('listitem');
  await expect(crew).toHaveCount(2);
  await expect(crew.filter({ hasText: 'Kurier 1' })).toBeVisible();

  await guest.reload();
  await expect(guest.getByRole('heading', { name: 'Poczekalnia' })).toBeVisible();
  await expect(crew).toHaveCount(2);
  await guest.getByRole('button', { name: 'Wyjdź z pokoju' }).click();
  await expect(guest.getByRole('heading', { name: 'Graj online' })).toBeVisible();
  expect(guest.url()).not.toContain('pokoj');
  await expect(host.getByRole('listitem')).toHaveCount(1);
});

test('the lobby shows a code to scan', async ({ page }) => {
  await createRoom(page);
  const qr = page.getByRole('img', { name: /Kod QR/ });
  await expect(qr).toBeVisible();
  expect(await qr.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
});

test('a broken connection is mended by itself', async ({ page }) => {
  const connections: WebSocketRoute[] = [];
  await page.routeWebSocket(/:2567/, (socket) => {
    socket.connectToServer();
    connections.push(socket);
  });
  await createRoom(page);
  await connections.at(-1)!.close({ code: 4010 });
  const notice = page.getByText('Łączymy ponownie');
  await expect(notice).toBeVisible();
  await expect(notice).toBeHidden();
  await page.getByRole('button', { name: 'Zacznij' }).click();
  await expect.poll(() => phaseOf(page)).toBe('driving');

  const start = await hostCarOn(page);
  await page.keyboard.down('ArrowUp');
  await expect
    .poll(async () => Math.hypot((await hostCarOn(page)).x - start.x))
    .toBeGreaterThan(50);
  await page.reload();
  await page.waitForFunction(() => window.__DG_ONLINE__?.getRoom() !== undefined);
});

test('a link to another room wins over the seat in the previous one', async ({
  page: host,
  browser,
}) => {
  await createRoom(host);
  const wanderer = await (await browser.newContext()).newPage();
  await createRoom(wanderer);
  await wanderer.goto(host.url());
  await expect(wanderer.getByRole('heading', { name: 'Graj online' })).toBeVisible();
  await wanderer.getByRole('button', { name: 'Dołącz' }).click();
  await expect(host.getByRole('listitem')).toHaveCount(2);
});

test('news from the room do not move the focus onto the start button', async ({
  page: host,
  browser,
}) => {
  const code = await createRoom(host);
  const copy = host.getByRole('button', { name: 'Kopiuj link' });
  await copy.focus();
  await joinWithCode(browser, code);
  await expect(host.getByRole('listitem')).toHaveCount(2);
  await expect(copy).toBeFocused();
});

test('a wrong code is explained', async ({ page }) => {
  await openOnline(page);
  const problem = page.getByRole('alert');
  await page.getByLabel('Kod pokoju').fill('12');
  await page.getByRole('button', { name: 'Dołącz' }).click();
  await expect(problem).toHaveText('Kod pokoju ma sześć cyfr.');
  await page.getByLabel('Kod pokoju').fill('100000');
  await page.getByLabel('Kod pokoju').press('Enter');
  await expect(problem).toContainText('Nie ma pokoju z takim kodem');
  await page.getByRole('button', { name: 'Wróć' }).click();
  await expect(page.getByRole('button', { name: 'Zacznij zmianę' })).toBeVisible();
});
