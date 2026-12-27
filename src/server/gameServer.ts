import { createRouter, defineRoom, defineServer, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { ROOM_NAME } from '../net/protocol';
import { createAdminPanel } from './admin/adminPanel';
import { createCodeSender, type SendCode } from './admin/mailer';
import { connectToDatabase, type Database } from './database';
import { DeliveryRoom } from './DeliveryRoom';
import { createJoinLimit } from './joinLimit';
import { readOnlineMaps } from './levels';
import { MatchLog } from './matchLog';
import type { ServerConfig } from './serverConfig';

/** What the server reaches outside; tests put their own in its place. */
export interface OutsideWorld {
  database: Database | undefined;
  sendCode: SendCode;
}

export function createGameServer(
  config: ServerConfig,
  { database, sendCode }: OutsideWorld = {
    database: config.databaseUrl ? connectToDatabase(config.databaseUrl) : undefined,
    sendCode: createCodeSender(config.mail),
  },
) {
  const { maxRooms, matchSeconds, joinsPerMinute, worldFolder } = config;
  const maps = readOnlineMaps(worldFolder);
  const matchLog = new MatchLog(database);
  const setup = { maps, maxRooms, matchSeconds, matchLog };
  const answerAdmin = createAdminPanel({
    database,
    matchLog,
    mapNames: new Map([...maps].map(([id, { name }]) => [id, name])),
    defaultAdmin: config.defaultAdmin,
    sendCode,
  });
  const limitJoins = createJoinLimit(joinsPerMinute);
  // Proxies such as Cloudflare replace answers with the non-standard statuses used otherwise.
  matchMaker.controller.standardHttpStatus = true;
  return defineServer({
    transport: new WebSocketTransport(),
    greet: false,
    rooms: { [ROOM_NAME]: defineRoom(DeliveryRoom, setup) },
    routes: createRouter(
      {},
      {
        onRequest: async (request) => (await answerAdmin(request)) ?? limitJoins(request),
      },
    ),
  });
}
