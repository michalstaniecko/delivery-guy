import {
  devices,
  expect as baseExpect,
  test as baseTest,
  type Page,
  type WebSocketRoute,
} from '@playwright/test';
import { Fingers, middleOf } from './support/fingers';
import { playButton } from './support/game';
import { startLongMatches, type LongMatches } from './support/longMatches';

/** The page of a second player, closed after the test, as a game left open slows down the next ones. */
const test = baseTest.extend<{ friend: Page; longMatches: LongMatches }>({
  friend: async ({ browser }, use) => {
    const context = await browser.newContext();
    await use(await context.newPage());
    await context.close();
  },
  longMatches: async ({ request }, use, { parallelIndex }) => {
    const longMatches = await startLongMatches(request, parallelIndex);
    await use(longMatches);
    longMatches.stop();
  },
});

/** Two players take turns loading the machine that runs the tests. */
test.slow();
const expect = baseExpect.configure({ timeout: 15_000 });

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

async function joinWithCode(page: Page, code: string, name = 'Janek'): Promise<void> {
  await openOnline(page);
  await page.getByLabel('Twoje imię').fill(name);
  await page.getByLabel('Kod pokoju').fill(code);
  await page.getByRole('button', { name: 'Dołącz' }).click();
  await expect(page.getByRole('heading', { name: 'Poczekalnia' })).toBeVisible();
}

const phaseOf = (page: Page) => page.evaluate(() => window.__DG_ONLINE__!.getRoom()?.phase);

/** Where a page draws the host's car; the host is the first in the room. */
const hostCarOn = (page: Page) =>
  page.evaluate(() => [...window.__DG_ONLINE__!.getCars().values()][0]!.position);

test('friends meet with a code, drive in one city and see the result', async ({
  page: host,
  friend: guest,
}) => {
  const code = await createRoom(host);
  expect(code).toMatch(/^\d{3} \d{3}$/);
  await joinWithCode(guest, code);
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

test('players tell each other which orders they go to', async ({
  page: host,
  friend: guest,
  longMatches,
}) => {
  await longMatches.invite(host);
  await longMatches.invite(guest);
  await joinWithCode(guest, await createRoom(host));
  await host.getByRole('button', { name: 'Zacznij' }).click();
  const tickets = (page: Page) =>
    page.getByRole('list', { name: 'Zlecenia' }).getByRole('listitem');
  await tickets(host).first().click();
  await expect(tickets(host).first()).toContainText('Ty');
  await expect(tickets(guest).first().getByText('O', { exact: true })).toBeVisible();
  await guest.keyboard.press('2');
  await expect(tickets(host).nth(1).getByText('J', { exact: true })).toBeVisible();
});

test('a finger chooses an order while another one accelerates', async ({
  browser,
  longMatches,
}) => {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13'];
  const context = await browser.newContext({
    viewport,
    userAgent,
    deviceScaleFactor,
    isMobile,
    hasTouch,
  });
  const page = await context.newPage();
  await longMatches.invite(page);
  await createRoom(page);
  await page.getByRole('button', { name: 'Zacznij' }).click();
  const ticket = page.getByRole('list', { name: 'Zlecenia' }).getByRole('listitem').first();
  await expect(ticket).toBeVisible();
  const fingers = await Fingers.on(page);
  await fingers.press(1, await middleOf(page.getByRole('button', { name: 'Gaz', exact: true })));
  await fingers.press(2, await middleOf(ticket));
  await expect(ticket).toContainText('Ty');
  await context.close();
});

test('a link leads to the room, and a reload keeps the seat', async ({
  page: host,
  friend: guest,
}) => {
  await createRoom(host);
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
  friend: wanderer,
}) => {
  await createRoom(host);
  await createRoom(wanderer);
  await wanderer.goto(host.url());
  await expect(wanderer.getByRole('heading', { name: 'Graj online' })).toBeVisible();
  await wanderer.getByRole('button', { name: 'Dołącz' }).click();
  await expect(host.getByRole('listitem')).toHaveCount(2);
});

test('news from the room do not move the focus onto the start button', async ({
  page: host,
  friend,
}) => {
  const code = await createRoom(host);
  const copy = host.getByRole('button', { name: 'Kopiuj link' });
  await copy.focus();
  await joinWithCode(friend, code);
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
  await expect(playButton(page)).toBeVisible();
});

test.describe('on a phone', () => {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13'];
  test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

  test('the edge of the window names every target out of view, clear of the buttons', async ({
    page,
  }, testInfo) => {
    await createRoom(page);
    await page.getByRole('button', { name: 'Zacznij' }).click();
    const names = page.locator('.edge-names__name:visible');
    const readMissing = () =>
      page.evaluate(() => {
        const { targets, edgeMarks, badges } = window.__DG_ONLINE__!.getGuidance()!;
        const away = targets.filter(({ isInView }) => !isInView);
        return {
          marks: away.length - edgeMarks.length,
          badges: badges.filter(({ id }) => away.some((target) => target.id === id)).length,
        };
      });
    await expect(names).not.toHaveCount(0);
    expect(await readMissing()).toEqual({ marks: 0, badges: 0 });
    await expect(names.filter({ hasText: /^\D+ \d+ m$/ })).toHaveCount(1);
    await testInfo.attach('names', { body: await page.screenshot(), contentType: 'image/png' });

    const isCovering = await page.evaluate(() => {
      const boxes = (selector: string) =>
        [...document.querySelectorAll(selector)]
          .map((element) => element.getBoundingClientRect())
          .filter(({ width }) => width > 0);
      const solid = boxes('.touch__button, .pause-button, .hud-corner, .ticket');
      return boxes('.edge-names__name').some((name) =>
        solid.some(
          (other) =>
            name.left < other.right &&
            other.left < name.right &&
            name.top < other.bottom &&
            other.top < name.bottom,
        ),
      );
    });
    expect(isCovering).toBe(false);
  });
});

test('the address of the page given as the game server is reported as a wrong setting', async ({
  page,
}) => {
  await page.route('**/config.json', (route) =>
    route.fulfill({ json: { gameServer: new URL(page.url()).host } }),
  );
  await openOnline(page);
  await page.getByRole('button', { name: 'Utwórz pokój' }).click();
  await expect(page.getByRole('alert')).toContainText('zły adres serwera gry');
});
