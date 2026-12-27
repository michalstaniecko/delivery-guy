import type { AddressInfo } from 'node:net';
import { Client } from '@colyseus/sdk';
import { expect, test } from '@playwright/test';
import { PROTOCOL_VERSION, ROOM_NAME } from '../src/net/protocol';
import { createGameServer } from '../src/server/gameServer';
import { createTestDatabase } from '../src/server/testDatabase';
import { readServerConfig } from '../src/server/serverConfig';

const OWNER = 'szef@example.com';

/** Its own server, so that the test can read the emails with codes. */
async function startServer() {
  const mailbox = new Map<string, string>();
  const config = readServerConfig({ ADMIN_EMAIL: OWNER });
  const server = createGameServer(config, {
    database: createTestDatabase(),
    sendCode: async (email, code) => void mailbox.set(email, code),
  });
  await server.listen(0);
  const { port } = server.transport.server!.address() as AddressInfo;
  return { server, mailbox, address: `localhost:${port}` };
}

test('an admin logs in with a code, watches a match and shares the panel', async ({ page }) => {
  const { server, mailbox, address } = await startServer();
  const logIn = async (email: string) => {
    await page.getByLabel('E-mail').fill(email);
    await page.getByRole('button', { name: 'Wyślij kod' }).click();
    await expect.poll(() => mailbox.has(email)).toBe(true);
    await page.getByLabel('Kod', { exact: true }).fill(mailbox.get(email)!);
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
  await server.gracefullyShutdown(false);
});
