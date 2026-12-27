import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Database } from '../database';
import { MatchLog } from '../matchLog';
import { createTestDatabase, emptyTables } from '../../../tools/localDatabase';
import { createAdminPanel } from './adminPanel';

const HOST = 'gra.example.com';
const OWNER = 'szef@example.com';

const database = await createTestDatabase();
let matchLog: MatchLog;
let mailbox: { email: string; code: string }[];
let answer: ReturnType<typeof createAdminPanel>;

const start = (defaultAdmin = OWNER, usedDatabase: Database = database) => {
  answer = createAdminPanel({
    database: usedDatabase,
    matchLog,
    mapNames: new Map([['zakole', 'Zakole']]),
    defaultAdmin,
    sendCode: async (email, code) => void mailbox.push({ email, code }),
  });
};

beforeEach(async () => {
  await emptyTables(database);
  matchLog = new MatchLog(database);
  mailbox = [];
  start();
});

afterEach(() => vi.restoreAllMocks());

/** Keeps cookies like a browser does. */
class Browser {
  private readonly cookies = new Map<string, string>();

  get = (path: string) => this.send(path, { method: 'GET' });

  post(path: string, fields: Record<string, string> = {}, headers: Record<string, string> = {}) {
    const body = new URLSearchParams(fields).toString();
    const length = String(body.length);
    const own = { origin: `https://${HOST}`, 'content-length': length, ...headers };
    return this.send(path, { method: 'POST', body, headers: own });
  }

  async logIn(email: string) {
    const sent = mailbox.length;
    await this.post('/admin/login', { email });
    await vi.waitFor(() => expect(mailbox.length).toBeGreaterThan(sent));
    return this.post('/admin/code', { code: mailbox.at(-1)?.code ?? '' });
  }

  private async send(path: string, init: { headers?: Record<string, string> } & RequestInit) {
    const cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
    const headers = { host: HOST, cookie, ...init.headers };
    const response = (await answer(new Request(`https://${HOST}${path}`, { ...init, headers })))!;
    for (const text of response.headers.getSetCookie()) {
      const [, name, value] = /^(\w+)=([^;]*)/.exec(text)!;
      this.cookies.set(name!, value!);
    }
    return response;
  }
}

const loggedIn = async (email = OWNER) => {
  const browser = new Browser();
  await browser.logIn(email);
  return browser;
};

describe('logging in', () => {
  it('takes the default admin through a code sent by email', async () => {
    const browser = new Browser();
    expect((await browser.get('/admin')).headers.get('location')).toBe('/admin/login');
    await browser.post('/admin/login', { email: ' Szef@Example.com ' });
    await vi.waitFor(() => expect(mailbox).toMatchObject([{ email: OWNER }]));
    const response = await browser.post('/admin/code', { code: mailbox[0]!.code });
    expect(response.headers.getSetCookie()[0]).toMatch(/HttpOnly; SameSite=Strict; Secure$/);
    expect((await browser.get('/admin')).status).toBe(200);
  });

  it('answers a stranger the same way, but sends nothing', async () => {
    const [admin, stranger] = [new Browser(), new Browser()];
    const right = await admin.post('/admin/login', { email: OWNER });
    const wrong = await stranger.post('/admin/login', { email: 'obcy@example.com' });
    expect([wrong.status, wrong.headers.get('location')]).toEqual([
      right.status,
      right.headers.get('location'),
    ]);
    await vi.waitFor(() => expect(mailbox).toHaveLength(1));
  });

  it('refuses a wrong code', async () => {
    const browser = new Browser();
    await browser.post('/admin/login', { email: OWNER });
    expect((await browser.post('/admin/code', { code: '1' })).status).toBe(400);
    expect((await browser.get('/admin')).status).toBe(303);
  });

  it('does not let anyone flood a mailbox', async () => {
    const askFrom = (address: string) =>
      new Browser().post('/admin/login', { email: OWNER }, { 'x-forwarded-for': address });
    for (let i = 0; i < 8; i++) await askFrom('1.1.1.1');
    await vi.waitFor(() => expect(mailbox).toHaveLength(5));
    expect((await askFrom('2.2.2.2')).status).toBe(303);
    for (let i = 0; i < 40; i++) await askFrom(`3.3.3.${i}`);
    await vi.waitFor(() => expect(mailbox).toHaveLength(30));
  });

  it('does not let one address guess without end', async () => {
    const browser = new Browser();
    let status = 0;
    for (let i = 0; i < 31; i++) status = (await browser.post('/admin/code', { code: '1' })).status;
    expect(status).toBe(429);
  });

  it('ends with logging out, also for a stolen cookie', async () => {
    const browser = await loggedIn();
    await browser.post('/admin/logout');
    expect((await browser.get('/admin')).status).toBe(303);
    expect(await database.query('SELECT * FROM sessions')).toEqual([]);
  });
});

describe('admins', () => {
  it('can be added with an email alone, and then log in', async () => {
    const owner = await loggedIn();
    await owner.post('/admin/admins', { email: 'Ola@example.com' });
    expect((await (await loggedIn('ola@example.com')).get('/admin')).status).toBe(200);
  });

  it('lose access at once when removed', async () => {
    const owner = await loggedIn();
    await owner.post('/admin/admins', { email: 'ola@example.com' });
    const ola = await loggedIn('ola@example.com');
    await owner.post('/admin/admins/remove', { email: 'ola@example.com' });
    expect((await ola.get('/admin')).status).toBe(303);
  });

  it('always include at least one', async () => {
    const owner = await loggedIn();
    await owner.post('/admin/admins/remove', { email: OWNER });
    expect((await owner.get('/admin')).status).toBe(200);
  });

  it('do not get a removed default admin back with a restart, only with a new address', async () => {
    const owner = await loggedIn();
    await owner.post('/admin/admins', { email: 'ola@example.com' });
    await owner.post('/admin/admins/remove', { email: OWNER });
    start();
    expect((await owner.get('/admin')).status).toBe(303);
    start('nowy@example.com');
    expect((await (await loggedIn('nowy@example.com')).get('/admin')).status).toBe(200);
  });

  it('always include one when two remove each other at the same moment', async () => {
    const owner = await loggedIn();
    await owner.post('/admin/admins', { email: 'ola@example.com' });
    const ola = await loggedIn('ola@example.com');
    await Promise.all([
      owner.post('/admin/admins/remove', { email: 'ola@example.com' }),
      ola.post('/admin/admins/remove', { email: OWNER }),
    ]);
    expect(await database.query('SELECT * FROM admins')).toHaveLength(1);
  });

  it('are shown and changed only by admins', async () => {
    const stranger = new Browser();
    expect((await stranger.get('/admin/admins')).status).toBe(303);
    await stranger.post('/admin/admins', { email: 'obcy@example.com' });
    await stranger.post('/admin/login', { email: 'obcy@example.com' });
    expect(mailbox).toEqual([]);
  });

  it('must have a real address, and nothing typed becomes markup', async () => {
    const owner = await loggedIn();
    expect((await owner.post('/admin/admins', { email: '<b>@x.pl' })).status).toBe(400);
    await owner.post('/admin/admins', { email: "o'neil&co@example.com" });
    const page = await (await owner.get('/admin/admins')).text();
    expect(page).toContain('o&#39;neil&#38;co@example.com');
  });
});

describe('matches', () => {
  it('are listed with their map, mode and players', async () => {
    await matchLog.start({ mapId: 'zakole', mode: 'race', players: 3, seconds: 60 }).settled();
    const page = await (await (await loggedIn()).get('/admin')).text();
    expect(page).toContain('Zakole');
    expect(page).toContain('Wyścig kurierów');
    expect(page).toContain('Trwa');
  });

  it('are split into pages', async () => {
    for (let i = 0; i < 51; i++) {
      const record = matchLog.start({ mapId: 'zakole', mode: 'coop', players: 1, seconds: 60 });
      record.end('finished');
      await record.settled();
    }
    const admin = await loggedIn();
    const rowsOf = (page: string) => page.match(/<td>Zakole<\/td>/g)?.length;
    const first = await (await admin.get('/admin')).text();
    expect(rowsOf(first)).toBe(50);
    const older = /href="(\/admin\?before=\d+)"/.exec(first)![1]!;
    expect(rowsOf(await (await admin.get(older)).text())).toBe(1);
  });
});

describe('the panel', () => {
  it('leaves other addresses to the game', async () => {
    expect(await answer(new Request(`https://${HOST}/matchmake/create/delivery`))).toBeUndefined();
    expect(await answer(new Request(`https://${HOST}/administrator`))).toBeUndefined();
  });

  it('refuses forms of other websites and huge ones', async () => {
    const owner = await loggedIn();
    const email = 'obcy@example.com';
    for (const headers of [{ origin: 'https://zla.example.com' }, { 'content-length': '999999' }]) {
      expect((await owner.post('/admin/admins', { email }, headers)).status).toBe(403);
    }
    expect(await (await owner.get('/admin/admins')).text()).not.toContain(email);
  });

  it('comes back by itself after the database was down', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let isUp = false;
    start(OWNER, {
      query: async (sql, values) => {
        if (!isUp) throw new Error('down');
        return database.query(sql, values);
      },
    });
    expect((await new Browser().get('/admin')).status).toBe(500);
    isUp = true;
    expect((await (await loggedIn()).get('/admin')).status).toBe(200);
    isUp = false;
    expect((await new Browser().post('/admin/login', { email: OWNER })).status).toBe(500);
  });

  it('says what is missing when the server has no database', async () => {
    answer = createAdminPanel({
      database: undefined,
      matchLog,
      mapNames: new Map(),
      defaultAdmin: OWNER,
      sendCode: async () => {},
    });
    expect((await new Browser().get('/admin')).status).toBe(503);
    expect(await answer(new Request(`https://${HOST}/`))).toBeUndefined();
  });
});
