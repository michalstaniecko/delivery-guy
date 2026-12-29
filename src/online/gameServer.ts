import { OnlineError } from './onlineError';

/**
 * File next to the page that tells where its game server is; filled in when the page is deployed
 * or the app is built.
 */
const CONFIG_URL = 'config.json';
const LOCAL_PORT = 2567;

type PageAddress = Pick<Location, 'protocol' | 'host' | 'hostname'>;

interface GameConfig {
  /** Empty where no address was set. */
  gameServer: string;
  /** Page where friends can play, given where this one is out of their reach. */
  page: string | undefined;
}

let configured: GameConfig | undefined;

/** Address of the game server, or undefined where there is none. */
export async function findGameServer(): Promise<string | undefined> {
  // Kept only once it is known, so that a failed download can be repeated.
  configured ??= await readConfig();
  const { gameServer } = configured;
  return gameServer ? serverAddress(gameServer, location) : localServer(location);
}

/**
 * Page to which players invite friends. The app is at an address that works only on its own phone,
 * so it names the page in its config, which is known since it found the game server.
 */
export const pageForFriends = (): string => configured?.page ?? location.href;

/** Address to connect to, whichever way it was typed in where the game was deployed. */
export function serverAddress(typed: string, page: PageAddress): string {
  const { isSecure, host } = readAddress(typed.trim(), page);
  if (host === page.host) throw misconfigured(typed, 'it is the address of this page');
  return `${isSecure ? 'wss' : 'ws'}://${host}`;
}

function readAddress(
  typed: string,
  { protocol }: PageAddress,
): { isSecure: boolean; host: string } {
  const address = typed.includes('://') ? typed : `${protocol}//${typed}`;
  // Read as http, for which the browser leaves out the usual ports, as it does in the page's address.
  const httpAddress = address.replace(/^ws/i, 'http');
  if (!/^https?:/i.test(httpAddress) || !URL.canParse(httpAddress)) {
    throw misconfigured(typed, 'it is not an address of a server');
  }
  const url = new URL(httpAddress);
  return { isSecure: url.protocol === 'https:', host: url.host };
}

function misconfigured(typed: string, reason: string): OnlineError {
  console.error(`GAME_SERVER_URL is '${typed}', but ${reason}.`);
  return new OnlineError('misconfigured');
}

/** Throws when there is no connection. */
async function readConfig(): Promise<GameConfig> {
  const response = await fetch(CONFIG_URL, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${CONFIG_URL}: ${response.status}`);
  const { gameServer, page } = (await response.json()) as Record<string, unknown>;
  return {
    gameServer: typeof gameServer === 'string' ? gameServer : '',
    page: typeof page === 'string' ? page : undefined,
  };
}

/** A page opened during development, also from a phone in the same network. */
function localServer({ protocol, hostname }: PageAddress): string | undefined {
  return protocol === 'http:' ? `ws://${hostname}:${LOCAL_PORT}` : undefined;
}
