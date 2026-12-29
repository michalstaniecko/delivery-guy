/**
 * Tells the built game where its server is, as the app has no server of its own to say so:
 * npx tsx tools/mobile/config.ts. Reads the addresses from the environment or `mobile.env`.
 */
import { existsSync, writeFileSync } from 'node:fs';
import { serverAddress } from '../../src/online/gameServer';

const ENV_FILE = 'mobile.env';

if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const page = new URL(readAddress('GAME_PAGE_URL', /^https:/));
const gameServer = serverAddress(readAddress('GAME_SERVER_URL', /^(wss|https):/), page);
writeFileSync('dist/config.json', JSON.stringify({ gameServer, page: page.href }));
console.log(`The app plays on ${gameServer} and invites to ${page.href}`);

/** Phones refuse connections that are not encrypted. */
function readAddress(name: string, secureScheme: RegExp): string {
  const address = process.env[name]?.trim() ?? '';
  if (!secureScheme.test(address) || !URL.canParse(address)) {
    throw new Error(`${name} must be an encrypted address, as in ${ENV_FILE}.example`);
  }
  return address;
}
