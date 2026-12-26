/** File next to the page that tells where its game server is; filled in when it is deployed. */
const CONFIG_URL = 'config.json';
const LOCAL_PORT = 2567;

let configured: string | undefined;

/** Address of the game server, or undefined where there is none. */
export async function findGameServer(): Promise<string | undefined> {
  // Kept only once it is known, so that a failed download can be repeated.
  configured ??= await readConfiguredServer();
  return configured || localServer(location);
}

/** Throws when there is no connection; empty where no address was set. */
async function readConfiguredServer(): Promise<string> {
  const response = await fetch(CONFIG_URL, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${CONFIG_URL}: ${response.status}`);
  const { gameServer } = (await response.json()) as { gameServer?: unknown };
  return typeof gameServer === 'string' ? gameServer : '';
}

/** A page opened during development, also from a phone in the same network. */
function localServer({ protocol, hostname }: Location): string | undefined {
  return protocol === 'http:' ? `ws://${hostname}:${LOCAL_PORT}` : undefined;
}
