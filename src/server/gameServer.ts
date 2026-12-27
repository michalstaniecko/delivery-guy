import { createRouter, defineRoom, defineServer, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { ROOM_NAME } from '../net/protocol';
import { DeliveryRoom } from './DeliveryRoom';
import { createJoinLimit } from './joinLimit';
import { readOnlineMaps } from './levels';
import type { ServerConfig } from './serverConfig';

export function createGameServer(config: ServerConfig) {
  const { maxRooms, matchSeconds, joinsPerMinute, worldFolder } = config;
  const setup = { maps: readOnlineMaps(worldFolder), maxRooms, matchSeconds };
  // Proxies such as Cloudflare replace answers with the non-standard statuses used otherwise.
  matchMaker.controller.standardHttpStatus = true;
  return defineServer({
    transport: new WebSocketTransport(),
    greet: false,
    rooms: { [ROOM_NAME]: defineRoom(DeliveryRoom, setup) },
    routes: createRouter({}, { onRequest: createJoinLimit(joinsPerMinute) }),
  });
}
