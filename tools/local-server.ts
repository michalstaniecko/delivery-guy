/**
 * The game server with everything that it needs: without DATABASE_URL it gets a database that lives
 * as long as this process.
 *
 *   npx tsx tools/local-server.ts [built server]
 */
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { startLocalDatabase } from './localDatabase';

const [server = 'src/server/main.ts'] = process.argv.slice(2);
process.env['DATABASE_URL'] ||= await startLocalDatabase();
process.env['ADMIN_EMAIL'] ||= 'admin@example.com';
await import(pathToFileURL(resolve(server)).href);
console.log(`Panel: /admin, log in as ${process.env['ADMIN_EMAIL']}`);
