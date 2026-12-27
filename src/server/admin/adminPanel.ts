import { createHash } from 'node:crypto';
import { RateLimiterMemory } from 'rate-limiter-flexible';
import { addressOf } from '../clientAddress';
import { untilItWorks, type Database } from '../database';
import type { MatchLog } from '../matchLog';
import { AdminList, parseEmail } from './adminList';
import { CODE_MINUTES, LoginCodes } from './loginCodes';
import type { SendCode } from './mailer';
import { adminsPage, codePage, loginPage, matchesPage, PATHS } from './pages';
import { Sessions, SESSION_SECONDS } from './sessions';
import { STYLES } from './styles';

export interface AdminPanelSetup {
  /** Without it there is no panel. */
  database: Database | undefined;
  matchLog: MatchLog;
  mapNames: ReadonlyMap<string, string>;
  /** The first admin, who can add the others. */
  defaultAdmin: string | undefined;
  sendCode: SendCode;
}

type Handler = (request: Request) => Promise<Response>;

const SESSION_COOKIE = 'dg_admin';
const LOGIN_COOKIE = 'dg_login';
const MATCHES_PER_PAGE = 50;
const MAX_FORM_BYTES = 2000;
const LIMIT_SECONDS = 15 * 60;
const TOO_MANY = 'Za dużo prób. Spróbuj ponownie za kwadrans.';

const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  // Without the address, browsers would send forms with the origin `null`.
  'referrer-policy': 'same-origin',
  'content-security-policy': [
    "default-src 'none'",
    `style-src 'sha256-${createHash('sha256').update(STYLES).digest('base64')}'`,
    "form-action 'self'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join('; '),
  // Colyseus lets every website read its answers; these are for the panel alone.
  'access-control-allow-origin': 'none',
  'access-control-allow-credentials': 'false',
};

/** Answers requests for `/admin` and leaves all the others alone. */
export function createAdminPanel(
  setup: AdminPanelSetup,
): (request: Request) => Promise<Response | undefined> {
  const { database, matchLog, mapNames, defaultAdmin, sendCode } = setup;
  if (!database) return answerWithoutDatabase;
  const admins = new AdminList(database);
  const sessions = new Sessions(database);
  const codes = new LoginCodes();
  const triesOfAddress = new RateLimiterMemory({ points: 30, duration: LIMIT_SECONDS });
  // The low limit counts each address apart, so that a stranger does not use up the admin's codes.
  const codesForEmailAtAddress = new RateLimiterMemory({ points: 5, duration: LIMIT_SECONDS });
  const codesForEmail = new RateLimiterMemory({ points: 30, duration: LIMIT_SECONDS });
  const addDefaultAdmin = untilItWorks(async () => {
    if (defaultAdmin) await admins.addDefault(defaultAdmin);
  });
  // Tried at once only to tell about a wrong address of the database as early as possible.
  addDefaultAdmin().catch((error: unknown) => console.error('Could not reach the database', error));

  const adminOf = async (request: Request) => {
    const token = readCookie(request, SESSION_COOKIE);
    return token ? sessions.emailOf(token) : undefined;
  };

  const forAdmins =
    (handle: (request: Request, email: string) => Promise<Response>): Handler =>
    async (request) => {
      const email = await adminOf(request);
      return email === undefined ? redirect(PATHS.login) : handle(request, email);
    };

  const showMatches = forAdmins(async (request) => {
    const before = Number(new URL(request.url).searchParams.get('before'));
    const isFirstPage = !(Number.isSafeInteger(before) && before > 0);
    const found = await matchLog.past(MATCHES_PER_PAGE + 1, isFirstPage ? undefined : before);
    const past = found.slice(0, MATCHES_PER_PAGE);
    return show(
      matchesPage({
        counts: await matchLog.count(),
        live: await matchLog.live(),
        past,
        olderThan: found.length > past.length ? past.at(-1)!.id : undefined,
        isFirstPage,
        nameOfMap: (id) => mapNames.get(id) ?? id,
      }),
    );
  });

  const sendToAdmin = async (email: string, code: string) => {
    if (await admins.has(email)) await sendCode(email, code);
  };

  const sendLoginCode: Handler = async (request) => {
    const email = parseEmail((await readForm(request)).get('email') ?? '');
    if (!email) return show(loginPage('Podaj poprawny adres e-mail.'), 400);
    const address = addressOf(request);
    const isAllowed =
      (await isWithin(triesOfAddress, address)) &&
      (await isWithin(codesForEmailAtAddress, `${address} ${email}`)) &&
      (await isWithin(codesForEmail, email));
    if (!isAllowed) return show(loginPage(TOO_MANY), 429);
    const { loginId, code } = codes.create(email);
    // Not awaited: the time of the answer would tell strangers which addresses are admins.
    sendToAdmin(email, code).catch((error: unknown) =>
      console.error('Could not send a login code', error),
    );
    return redirect(PATHS.code, cookie(request, LOGIN_COOKIE, loginId, CODE_MINUTES * 60));
  };

  const logIn: Handler = async (request) => {
    const typedCode = (await readForm(request)).get('code') ?? '';
    if (!(await isWithin(triesOfAddress, addressOf(request)))) return show(codePage(TOO_MANY), 429);
    const email = codes.redeem(readCookie(request, LOGIN_COOKIE) ?? '', typedCode);
    if (!email || !(await admins.has(email))) {
      return show(codePage('Kod jest błędny albo wygasł. Sprawdź go lub wyślij nowy.'), 400);
    }
    return redirect(
      PATHS.matches,
      cookie(request, SESSION_COOKIE, await sessions.open(email), SESSION_SECONDS),
      cookie(request, LOGIN_COOKIE, '', 0),
    );
  };

  const logOut: Handler = async (request) => {
    await sessions.close(readCookie(request, SESSION_COOKIE) ?? '');
    return redirect(PATHS.login, cookie(request, SESSION_COOKIE, '', 0));
  };

  const showAdmins = forAdmins(async (_request, ownEmail) =>
    show(adminsPage(await admins.emails(), ownEmail)),
  );

  const addAdmin = forAdmins(async (request, ownEmail) => {
    const email = parseEmail((await readForm(request)).get('email') ?? '');
    if (!email) {
      return show(adminsPage(await admins.emails(), ownEmail, 'Podaj poprawny adres e-mail.'), 400);
    }
    await admins.add(email);
    return redirect(PATHS.admins);
  });

  const removeAdmin = forAdmins(async (request) => {
    await admins.remove((await readForm(request)).get('email') ?? '');
    return redirect(PATHS.admins);
  });

  const handlers: Record<string, Handler> = {
    [`GET ${PATHS.matches}`]: showMatches,
    [`GET ${PATHS.login}`]: async (request) =>
      (await adminOf(request)) === undefined ? show(loginPage()) : redirect(PATHS.matches),
    [`POST ${PATHS.login}`]: sendLoginCode,
    [`GET ${PATHS.code}`]: async () => show(codePage()),
    [`POST ${PATHS.code}`]: logIn,
    [`POST ${PATHS.logout}`]: logOut,
    [`GET ${PATHS.admins}`]: showAdmins,
    [`POST ${PATHS.admins}`]: addAdmin,
    [`POST ${PATHS.removeAdmin}`]: removeAdmin,
  };

  return async (request: Request): Promise<Response | undefined> => {
    const path = panelPathOf(request);
    if (path === undefined) return undefined;
    const handler = handlers[`${request.method} ${path}`];
    if (!handler) return new Response('Not found', { status: 404, headers: plainText() });
    if (request.method === 'POST' && !isOwnForm(request)) {
      return new Response('Forbidden', { status: 403, headers: plainText() });
    }
    try {
      await addDefaultAdmin();
      return await handler(request);
    } catch (error) {
      // Left alone, it would stop the server together with its matches.
      console.error('The admin panel failed', error);
      return new Response('Server error', { status: 500, headers: plainText() });
    }
  };
}

async function answerWithoutDatabase(request: Request): Promise<Response | undefined> {
  if (panelPathOf(request) === undefined) return undefined;
  return new Response('Set DATABASE_URL to use the panel', { status: 503, headers: plainText() });
}

function panelPathOf(request: Request): string | undefined {
  const path = new URL(request.url).pathname.replace(/\/$/, '');
  return path === PATHS.matches || path.startsWith(`${PATHS.matches}/`) ? path : undefined;
}

/** Whether a page of this panel sent the form, and not another website on the admin's behalf. */
function isOwnForm(request: Request): boolean {
  const origin = request.headers.get('origin');
  const length = Number(request.headers.get('content-length') ?? Infinity);
  return (
    origin !== null &&
    URL.canParse(origin) &&
    new URL(origin).host === request.headers.get('host') &&
    length <= MAX_FORM_BYTES
  );
}

async function readForm(request: Request): Promise<URLSearchParams> {
  return new URLSearchParams(await request.text());
}

async function isWithin(limiter: RateLimiterMemory, key: string): Promise<boolean> {
  return limiter.consume(key).then(
    () => true,
    () => false,
  );
}

function show(page: string, status = 200): Response {
  return new Response(page, { status, headers: HEADERS });
}

function redirect(location: string, ...cookies: string[]): Response {
  const headers = new Headers({ ...HEADERS, location });
  for (const value of cookies) headers.append('set-cookie', value);
  return new Response(null, { status: 303, headers });
}

function plainText() {
  return { ...HEADERS, 'content-type': 'text/plain' };
}

function cookie(request: Request, name: string, value: string, seconds: number): string {
  const isSecure = new URL(request.url).protocol === 'https:';
  const scope = `Path=${PATHS.matches}; HttpOnly; SameSite=Strict${isSecure ? '; Secure' : ''}`;
  return `${name}=${value}; Max-Age=${seconds}; ${scope}`;
}

function readCookie(request: Request, name: string): string | undefined {
  const cookies = request.headers.get('cookie')?.split(';') ?? [];
  const prefix = `${name}=`;
  return cookies
    .map((text) => text.trim())
    .find((text) => text.startsWith(prefix))
    ?.slice(prefix.length);
}
