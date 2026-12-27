import { spawn } from 'node:child_process';
import { Client } from '@colyseus/sdk';
import { expect, test as baseTest } from '@playwright/test';
import { PROTOCOL_VERSION, ROOM_NAME } from '../src/net/protocol';
import { createTestDatabaseUrl } from '../tools/localDatabase';
import { startMailServer } from './support/mailServer';

const OWNER = 'szef@example.com';

/** Another server than the one of the online tests, whose matches would get in the way. */
const PORT = 2568;

const test = baseTest.extend<{ mail: Awaited<ReturnType<typeof startMailServer>> }>({
  mail: async ({ request }, use) => {
    const mail = await startMailServer();
    const env = {
      ...process.env,
      PORT: String(PORT),
      DATABASE_URL: await createTestDatabaseUrl(),
      ADMIN_EMAIL: OWNER,
      SMTP_HOST: 'localhost',
      SMTP_PORT: String(mail.port),
      MAIL_FROM: 'Delivery Guy <gra@example.com>',
    };
    const command = ['--import', 'tsx', 'tools/local-server.ts'];
    const server = spawn(process.execPath, command, { env, stdio: 'inherit' });
    const isUp = () =>
      request.get(`http://localhost:${PORT}/admin/login`).then(
        (response) => response.ok(),
        () => false,
      );
    await expect.poll(isUp).toBe(true);
    await use(mail);
    server.kill('SIGKILL');
    mail.stop();
  },
});

test('an admin logs in with a code, watches a match and shares the panel', async ({
  page,
  mail,
}) => {
  const address = `localhost:${PORT}`;
  const logIn = async (email: string) => {
    await page.getByLabel('E-mail').fill(email);
    await page.getByRole('button', { name: 'Wyślij kod' }).click();
    await expect.poll(() => mail.codeFor(email)).toBeDefined();
    await page.getByLabel('Kod', { exact: true }).fill(mail.codeFor(email)!);
    await page.getByRole('button', { name: 'Zaloguj się' }).click();
    await expect(page.getByRole('heading', { name: 'Mecze online' })).toBeVisible();
  };

  await page.goto(`http://${address}/admin`);
  await logIn(OWNER);
  await expect(page.getByText('Nikt teraz nie gra.')).toBeVisible();

  const room = await new Client(`ws://${address}`).create(ROOM_NAME, {
    protocolVersion: PROTOCOL_VERSION,
    name: 'Ola',
    vehicle: 'van',
    mapId: 'zakole',
    mode: 'race',
  });
  room.onMessage('*', () => {});
  room.send('start');
  // The page brings the news by itself.
  const match = page.getByRole('row').filter({ hasText: 'Zakole' });
  await expect(match).toContainText('Trwa', { timeout: 20_000 });
  await expect(page.locator('body')).not.toContainText('Ola');
  await room.leave();
  await expect(match).toContainText('Gracze wyszli', { timeout: 20_000 });

  await page.getByRole('link', { name: 'Administratorzy' }).click();
  await page.getByLabel('E-mail').fill('ola@example.com');
  await page.getByRole('button', { name: 'Dodaj' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'Wyloguj' }).click();
  await logIn('ola@example.com');
  await page.getByRole('link', { name: 'Administratorzy' }).click();
  await page.getByRole('button', { name: `Usuń ${OWNER}` }).click();
  await expect(page.getByRole('listitem')).toHaveText(/ola@example\.com \(Ty\)/);
});

test('the built server reaches its database', async ({ request }) => {
  expect((await request.get('http://localhost:2567/admin/login')).ok()).toBe(true);
});
