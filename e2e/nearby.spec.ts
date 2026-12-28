import { expect as baseExpect, test, type Page } from '@playwright/test';
import { connectPagesAsPhones } from './support/lanPlugin';

/** Two players take turns loading the machine that runs the tests. */
test.slow();
const expect = baseExpect.configure({ timeout: 15_000 });

async function openNearby(page: Page, name: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Graj przez hotspot' }).click();
  await page.getByLabel('Twoje imię').fill(name);
}

const phaseOf = (page: Page) => page.evaluate(() => window.__DG_ONLINE__!.getRoom()?.phase);
/** The host is the first in the room. */
const hostCarOn = (page: Page) =>
  page.evaluate(() => [...window.__DG_ONLINE__!.getCars().values()][0]!.position);

test('a browser, which cannot connect phones, does not offer it', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Graj online' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Graj przez hotspot' })).toHaveCount(0);
});

test('phones nearby find each other, drive in one city and part when the host leaves', async ({
  context,
}) => {
  await connectPagesAsPhones(context);
  const [host, guest] = [await context.newPage(), await context.newPage()];
  await openNearby(guest, 'Janek');
  await expect(guest.getByText('Szukamy gier w tej sieci')).toBeVisible();
  await openNearby(host, 'Ola');
  await host.getByRole('button', { name: 'Utwórz pokój' }).click();
  await expect(host.getByText('172.20.10.1')).toBeVisible();

  await guest.getByRole('button', { name: 'Dołącz: Ola' }).click();
  await expect(guest.getByText('Gospodarzem jest Ola')).toBeVisible();
  await expect(host.getByRole('listitem').filter({ hasText: 'Janek' })).toBeVisible();

  await host.getByRole('button', { name: 'Zacznij' }).click();
  await expect.poll(() => phaseOf(guest)).toBe('driving');
  const start = await hostCarOn(guest);
  await host.keyboard.down('ArrowUp');
  await expect
    .poll(async () => {
      const { x, y } = await hostCarOn(guest);
      return Math.hypot(x - start.x, y - start.y);
    })
    .toBeGreaterThan(100);
  await host.keyboard.up('ArrowUp');

  await host.keyboard.press('Escape');
  await host.getByRole('button', { name: 'Wyjdź z pokoju' }).click();
  await expect(host.getByRole('heading', { name: 'Graj przez hotspot' })).toBeVisible();
  await expect(guest.getByRole('alert')).toContainText('Połączenie z pokojem zostało zerwane');
});

test('a wrong address is explained', async ({ context, page }) => {
  await connectPagesAsPhones(context);
  await openNearby(page, 'Janek');
  await page.getByLabel(/Adres z telefonu/).fill('172.20');
  await page.getByRole('button', { name: 'Dołącz', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('cztery liczby z kropkami');
});
